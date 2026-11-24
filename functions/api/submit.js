import { getDb, jsonResponse, errorResponse } from './_db.js';
import { respondents, answers, results } from '../../src/db/schema.js';

export async function onRequestPost(context) {
  try {
    const db = getDb(context.env);
    const body = await context.request.json().catch(() => ({}));
    const { identity, answers: surveyAnswers, result, surveyType, lingkup } = body;

    console.log('DEBUG: Payload diterima:', JSON.stringify({ surveyType, lingkup, identity }, null, 2));

    if (!identity || !surveyAnswers || !result) {
      return jsonResponse({ success: false, error: 'Payload tidak lengkap' }, 400);
    }

    // 1. Simpan Data Responden (Identity) ke tabel 'respondents'
    console.log('DEBUG: Menyimpan responden...');
    const result_insert = await db.insert(respondents).values({
      surveyType,
      lingkup,
      nama: identity.nama || identity.responden_nama || '',
      kabupaten: identity.kabupaten || '',
      desa: identity.desa || '',
      sekolah: identity.sekolah || '',
      tbm: identity.tbm || '',
      rt: identity.rt || '',
      rw: identity.rw || '',
      noTbm: identity.no_tbm || 'Tidak pernah',
    }).returning();

    if (!result_insert || result_insert.length === 0) {
      throw new Error('Gagal menyimpan responden: Database tidak mengembalikan data');
    }
    const insertedRespondent = result_insert[0];
    console.log('DEBUG: Responden disimpan, ID:', insertedRespondent.id);

    // 2. Simpan Semua Jawaban ke tabel 'answers'
    console.log('DEBUG: Menyimpan jawaban...');
    const answerRows = [];
    Object.entries(surveyAnswers).forEach(([code, val]) => {
      const parsedVal = parseInt(val);
      if (Array.isArray(val)) {
        val.forEach(v => {
          const pv = parseInt(v);
          if (!isNaN(pv)) {
            answerRows.push({
              respondentId: insertedRespondent.id,
              questionCode: code,
              value: pv,
            });
          }
        });
      } else if (!isNaN(parsedVal)) {
        answerRows.push({
          respondentId: insertedRespondent.id,
          questionCode: code,
          value: parsedVal,
        });
      }
    });

    if (answerRows.length > 0) {
      // Cloudflare D1 has a hard limit of 100 bound parameters per query.
      // Each answer row has 3 bound parameters (respondent_id, question_code, value).
      // Chunking by 20 rows (60 parameters) ensures we stay well within the limit.
      const CHUNK_SIZE = 20;
      for (let i = 0; i < answerRows.length; i += CHUNK_SIZE) {
        const chunk = answerRows.slice(i, i + CHUNK_SIZE);
        await db.insert(answers).values(chunk);
      }
    }
    console.log(`DEBUG: ${answerRows.length} jawaban disimpan.`);

    // 3. Simpan Hasil Skor Akhir ke tabel 'results'
    console.log('DEBUG: Menyimpan hasil...');
    await db.insert(results).values({
      respondentId: insertedRespondent.id,
      totalScore: parseFloat(result.score) || 0,
      weightedAvg: parseFloat(result.weightedAvg) || 0,
      category: result.category,
    });

    console.log('DEBUG: Berhasil simpan semua data.');

    return jsonResponse({ 
      success: true, 
      userId: insertedRespondent.id,
      message: 'Data berhasil disimpan ke Cloudflare D1' 
    });

  } catch (error) {
    console.error('SERVER ERROR (Submit):', error);
    return errorResponse(error);
  }
}
