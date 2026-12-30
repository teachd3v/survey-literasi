import { getDb, jsonResponse, errorResponse, getQueryParams, buildExactSurveyTypeWhere, buildExactLingkupWhere, buildFuzzyWhere, buildPhaseWhere } from './_db.js';
import { respondents, results } from '../../src/db/schema.js';
import { eq, avg, count, and, sql } from 'drizzle-orm';

function buildWhere(type, tbmVisit, lingkup, kabupaten, desa, sekolah, tbm, phase) {
  const conds = [buildExactSurveyTypeWhere(respondents.surveyType, type)];
  
  if (phase && phase !== 'all') {
    conds.push(buildPhaseWhere(respondents.createdAt, phase));
  }

  if (tbmVisit && tbmVisit !== 'Semua') {
    conds.push(buildFuzzyWhere(respondents.noTbm, tbmVisit));
  }
  
  if (lingkup && lingkup !== 'all') {
    conds.push(buildExactLingkupWhere(respondents.lingkup, lingkup));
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

export async function onRequestGet(context) {
  try {
    const db = getDb(context.env);
    const query = getQueryParams(context.request);
    const { 
      type = 'literasi', 
      tbmVisit,
      lingkup,
      kabupaten,
      desa,
      sekolah,
      tbm,
      phase = 'all'
    } = query;
    
    const where = buildWhere(type, tbmVisit || '', lingkup || 'all', kabupaten || '', desa || '', sekolah || '', tbm || '', phase);
    const whereBaseline = buildWhere(type, tbmVisit || '', lingkup || 'all', kabupaten || '', desa || '', sekolah || '', tbm || '', 'baseline');
    const whereEndline = buildWhere(type, tbmVisit || '', lingkup || 'all', kabupaten || '', desa || '', sekolah || '', tbm || '', 'endline');

    // Step 1: Diagnostic match (Survey Type + Lingkup ONLY)
    const diagnosticWhere = and(
      buildExactSurveyTypeWhere(respondents.surveyType, type),
      lingkup && lingkup !== 'all' ? buildExactLingkupWhere(respondents.lingkup, lingkup) : sql`1=1`
    );
    
    const [activeSummary, baselineSummary, endlineSummary, diagnosticRes] = await Promise.all([
      queryPhaseSummary(db, where),
      queryPhaseSummary(db, whereBaseline),
      queryPhaseSummary(db, whereEndline),
      db.select({ count: count() }).from(respondents).where(diagnosticWhere)
    ]);

    const baselineCount = Number(diagnosticRes[0]?.count || 0);

    return jsonResponse({
      totalResponses: activeSummary.totalResponses,
      avgScore: activeSummary.avgScore,
      categoryDistribution: activeSummary.categoryDistribution,
      lingkupStats: activeSummary.lingkupStats,
      phaseTrend: {
        baseline: baselineSummary,
        endline: endlineSummary,
      },
      debug: activeSummary.totalResponses === 0 ? {
        params: query,
        baselineCount,
        status: 'Filtered out'
      } : undefined
    }, 200, { 'Cache-Control': 'public, max-age=60, s-maxage=120' });

  } catch (error) {
    console.error('SERVER ERROR (Stats):', error);
    return errorResponse(error);
  }
}
