import axios from 'axios';

/**
 * Mengirim data survey ke Neon DB melalui Vercel Serverless Function
 * @param {Object} payload 
 * @returns {Promise}
 */
export async function submitToNeon(payload) {
  try {
    // Payload harus berisi: identity, answers, result, surveyType, lingkup
    const response = await axios.post('/api/submit', payload);
    return response.data;
  } catch (error) {
    console.error('Service Error (Neon):', error.response?.data || error.message);
    throw new Error(error.response?.data?.error || 'Gagal menyimpan data ke database.');
  }
}

export async function fetchNeonStats(surveyType, { dateFrom, dateTo, tbmVisit, lingkup, kabupaten, desa, sekolah, tbm, phase } = {}) {
  try {
    const params = { type: surveyType };
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (tbmVisit) params.tbmVisit = tbmVisit;
    if (lingkup) params.lingkup = lingkup;
    if (kabupaten) params.kabupaten = kabupaten;
    if (desa) params.desa = desa;
    if (sekolah) params.sekolah = sekolah;
    if (tbm) params.tbm = tbm;
    if (phase && phase !== 'all') params.phase = phase;
    const response = await axios.get('/api/stats', { params });
    return response.data;
  } catch (error) {
    console.error('Service Error (Stats):', error);
    throw error;
  }
}

export async function fetchNeonComparison(surveyType, groupBy, { dateFrom, dateTo, tbmVisit, lingkup, kabupaten, desa, sekolah, tbm, phase } = {}) {
  try {
    const params = { type: surveyType, groupBy };
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (tbmVisit) params.tbmVisit = tbmVisit;
    if (lingkup) params.lingkup = lingkup;
    if (kabupaten) params.kabupaten = kabupaten;
    if (desa) params.desa = desa;
    if (sekolah) params.sekolah = sekolah;
    if (tbm) params.tbm = tbm;
    if (phase && phase !== 'all') params.phase = phase;
    const response = await axios.get('/api/comparison', { params });
    return response.data;
  } catch (error) {
    console.error('Service Error (Comparison):', error);
    throw error;
  }
}

export async function fetchNeonCategoricalStats(surveyType, lingkup, { dateFrom, dateTo, tbmVisit, kabupaten, desa, sekolah, tbm, phase } = {}) {
  try {
    const params = { type: surveyType, lingkup };
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (tbmVisit) params.tbmVisit = tbmVisit;
    if (kabupaten) params.kabupaten = kabupaten;
    if (desa) params.desa = desa;
    if (sekolah) params.sekolah = sekolah;
    if (tbm) params.tbm = tbm;
    if (phase && phase !== 'all') params.phase = phase;
    const response = await axios.get('/api/categorical-stats', { params });
    return response.data;
  } catch (error) {
    console.error('Service Error (Categorical Stats):', error);
    throw error;
  }
}

export async function fetchNeonIndicators(surveyType, lingkup, { dateFrom, dateTo, tbmVisit, kabupaten, desa, sekolah, tbm, phase } = {}) {
  try {
    const params = { type: surveyType, lingkup };
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (tbmVisit) params.tbmVisit = tbmVisit;
    if (kabupaten) params.kabupaten = kabupaten;
    if (desa) params.desa = desa;
    if (sekolah) params.sekolah = sekolah;
    if (tbm) params.tbm = tbm;
    if (phase && phase !== 'all') params.phase = phase;
    const response = await axios.get('/api/indicators', { params });
    return response.data;
  } catch (error) {
    console.error('Service Error (Indicators):', error);
    throw error;
  }
}

export async function fetchNeonRespondents(surveyType, { dateFrom, dateTo, tbmVisit, lingkup, kabupaten, desa, sekolah, tbm, phase } = {}) {
  try {
    const params = { type: surveyType };
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (tbmVisit) params.tbmVisit = tbmVisit;
    if (lingkup) params.lingkup = lingkup;
    if (kabupaten) params.kabupaten = kabupaten;
    if (desa) params.desa = desa;
    if (sekolah) params.sekolah = sekolah;
    if (tbm) params.tbm = tbm;
    if (phase && phase !== 'all') params.phase = phase;
    const response = await axios.get('/api/respondents', { params });
    return response.data;
  } catch (error) {
    console.error('Service Error (Respondents):', error);
    throw error;
  }
}

export async function deleteRespondent(id) {
  try {
    const response = await axios.delete('/api/delete-respondent', { params: { id } });
    return response.data;
  } catch (error) {
    console.error('Service Error (Delete Respondent):', error);
    throw error;
  }
}

export async function fetchSurveySettings() {
  try {
    const response = await axios.get('/api/get-settings');
    return response.data;
  } catch (error) {
    console.error('Service Error (Fetch Settings):', error);
    throw error;
  }
}

export async function updateSurveySetting(key, value) {
  try {
    const response = await axios.post('/api/set-settings', { key, value });
    return response.data;
  } catch (error) {
    console.error('Service Error (Update Setting):', error);
    throw error;
  }
}


