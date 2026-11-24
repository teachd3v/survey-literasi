import { getDb } from './_db.js';
import { respondents, results } from '../src/db/schema.js';
import { eq, avg, count, and, sql, ilike, or } from 'drizzle-orm';

/**
 * Super robust fuzzy filter builder using schema objects
 */
function buildFuzzyWhere(column, value) {
  if (!value || value.trim() === '') return null;
  const fuzzy = '%' + value.trim().replace(/[^a-zA-Z0-9]/g, '%') + '%';
  return ilike(column, fuzzy);
}

function buildPhaseWhere(column, phase) {
  if (!phase || phase === 'all') return null;
  const p = phase.trim().toLowerCase();
  if (p === 'baseline') {
    return or(ilike(column, '2026-05%'), ilike(column, '2026-06%'));
  }
  if (p === 'endline') {
    return ilike(column, '2026-11%');
  }
  return null;
}

function buildWhere(type, tbmVisit, lingkup, kabupaten, desa, sekolah, tbm, phase) {
  const conds = [ilike(respondents.surveyType, `%${type.trim()}%`)];
  
  if (phase && phase !== 'all') {
    conds.push(buildPhaseWhere(respondents.createdAt, phase));
  }

  if (tbmVisit && tbmVisit !== 'Semua') {
    conds.push(buildFuzzyWhere(respondents.noTbm, tbmVisit));
  }
  
  if (lingkup && lingkup !== 'all') {
    conds.push(buildFuzzyWhere(respondents.lingkup, lingkup));
  }
  
  if (kabupaten && kabupaten.trim() !== '') {
    conds.push(buildFuzzyWhere(respondents.kabupaten, kabupaten));
  }
  
  if (desa && desa.trim() !== '') {
    conds.push(buildFuzzyWhere(respondents.desa, desa));
  }
  
  if (sekolah && sekolah.trim() !== '') {
    conds.push(buildFuzzyWhere(respondents.sekolah, sekolah));
  }

  if (tbm && tbm.trim() !== '') {
    conds.push(buildFuzzyWhere(respondents.tbm, tbm));
  }
  
  return and(...conds.filter(Boolean));
}

async function queryPhaseSummary(db, whereClause) {
  const [totalRes, avgRes, catRes, lingkupRes] = await Promise.all([
    db.select({ count: count() }).from(respondents).where(whereClause),
    db.select({ avg: avg(results.weightedAvg) })
      .from(results)
      .innerJoin(respondents, eq(results.respondentId, respondents.id))
      .where(whereClause),
    db.select({ category: results.category, count: count() })
      .from(results)
      .innerJoin(respondents, eq(results.respondentId, respondents.id))
      .where(whereClause)
      .groupBy(results.category),
    db.select({
      lingkup: respondents.lingkup,
      avg_score: avg(results.weightedAvg),
      count: count(),
    })
      .from(results)
      .innerJoin(respondents, eq(results.respondentId, respondents.id))
      .where(whereClause)
      .groupBy(respondents.lingkup),
  ]);

  return {
    totalResponses: Number(totalRes[0]?.count || 0),
    avgScore: parseFloat(avgRes[0]?.avg) || 0,
    categoryDistribution: catRes.reduce((acc, row) => {
      if (row.category) acc[row.category] = Number(row.count);
      return acc;
    }, {}),
    lingkupStats: lingkupRes.map(row => ({
      lingkup: row.lingkup,
      avg_score: parseFloat(row.avg_score) || 0,
      count: Number(row.count),
    })),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const db = getDb();
    const { 
      type = 'literasi', 
      tbmVisit,
      lingkup,
      kabupaten,
      desa,
      sekolah,
      tbm,
      phase = 'all'
    } = req.query;
    
    const where = buildWhere(type, tbmVisit || '', lingkup || 'all', kabupaten || '', desa || '', sekolah || '', tbm || '', phase);
    const whereBaseline = buildWhere(type, tbmVisit || '', lingkup || 'all', kabupaten || '', desa || '', sekolah || '', tbm || '', 'baseline');
    const whereEndline = buildWhere(type, tbmVisit || '', lingkup || 'all', kabupaten || '', desa || '', sekolah || '', tbm || '', 'endline');

    // Step 1: Diagnostic match (Survey Type + Lingkup ONLY)
    const diagnosticWhere = and(
      ilike(respondents.surveyType, `%${type.trim()}%`),
      lingkup && lingkup !== 'all' ? ilike(respondents.lingkup, `%${lingkup.trim()}%`) : sql`1=1`
    );
    
    const [activeSummary, baselineSummary, endlineSummary, diagnosticRes] = await Promise.all([
      queryPhaseSummary(db, where),
      queryPhaseSummary(db, whereBaseline),
      queryPhaseSummary(db, whereEndline),
      db.select({ count: count() }).from(respondents).where(diagnosticWhere)
    ]);

    const baselineCount = Number(diagnosticRes[0]?.count || 0);

    return res.status(200).json({
      totalResponses: activeSummary.totalResponses,
      avgScore: activeSummary.avgScore,
      categoryDistribution: activeSummary.categoryDistribution,
      lingkupStats: activeSummary.lingkupStats,
      phaseTrend: {
        baseline: baselineSummary,
        endline: endlineSummary,
      },
      debug: activeSummary.totalResponses === 0 ? {
        params: req.query,
        baselineCount,
        status: 'Filtered out'
      } : undefined
    });

  } catch (error) {
    console.error('SERVER ERROR (Stats):', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}
