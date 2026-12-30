import { getDb, jsonResponse, errorResponse, getQueryParams, buildExactSurveyTypeWhere, buildExactLingkupWhere, buildFuzzyWhere, buildPhaseWhere } from './_db.js';
import { respondents, results } from '../../src/db/schema.js';
import { eq, and } from 'drizzle-orm';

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

    const rows = await db.select({
      id: respondents.id,
      nama: respondents.nama,
      kabupaten: respondents.kabupaten,
      desa: respondents.desa,
      sekolah: respondents.sekolah,
      tbm: respondents.tbm,
      rt: respondents.rt,
      rw: respondents.rw,
      surveyType: respondents.surveyType,
      lingkup: respondents.lingkup,
      createdAt: respondents.createdAt,
      weightedAvg: results.weightedAvg,
      category: results.category,
    })
      .from(respondents)
      .leftJoin(results, eq(respondents.id, results.respondentId))
      .where(where);

    return jsonResponse(rows);
  } catch (error) {
    console.error('SERVER ERROR (Respondents):', error);
    return errorResponse(error);
  }
}
