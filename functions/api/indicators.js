import { getDb, jsonResponse, errorResponse, getQueryParams, buildExactSurveyTypeWhere, buildExactLingkupWhere, buildFuzzyWhere, buildPhaseWhere } from './_db.js';
import { respondents, answers } from '../../src/db/schema.js';
import { eq, avg, and, like } from 'drizzle-orm';

export async function onRequestGet(context) {
  try {
    const db = getDb(context.env);
    const query = getQueryParams(context.request);
    const { 
      type = 'literasi', 
      lingkup, 
      tbmVisit,
      kabupaten,
      desa,
      sekolah,
      tbm,
      phase = 'all'
    } = query;

    console.log('DEBUG: Indicators API Query:', JSON.stringify(query, null, 2));

    if (!lingkup) {
      return jsonResponse({ error: 'lingkup is required' }, 400);
    }

    const conds = [];
    conds.push(buildExactSurveyTypeWhere(respondents.surveyType, type));
    conds.push(buildExactLingkupWhere(respondents.lingkup, lingkup));
    
    if (phase && phase !== 'all') {
      conds.push(buildPhaseWhere(respondents.createdAt, phase));
    }
    if (tbmVisit && tbmVisit !== 'Semua') {
      conds.push(like(respondents.noTbm, `%${tbmVisit.trim()}%`));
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

    const filteredConds = conds.filter(Boolean);

    const rows = await db.select({
      indicator: answers.questionCode,
      value: avg(answers.value),
    })
      .from(answers)
      .innerJoin(respondents, eq(answers.respondentId, respondents.id))
      .where(and(...filteredConds))
      .groupBy(answers.questionCode);

    console.log('DEBUG: Indicators API Result Count:', rows.length);

    return jsonResponse(
      rows.map(row => ({
        indicator: row.indicator,
        value: parseFloat(row.value) || 0,
      })),
      200,
      { 'Cache-Control': 'public, max-age=60, s-maxage=120' }
    );

  } catch (error) {
    console.error('SERVER ERROR (Indicators):', error);
    return errorResponse(error);
  }
}
