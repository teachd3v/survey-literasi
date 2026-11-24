import { getDb, jsonResponse, errorResponse, getQueryParams } from './_db.js';
import { respondents } from '../../src/db/schema.js';
import { eq } from 'drizzle-orm';

async function handleDelete(context) {
  try {
    const db = getDb(context.env);
    const query = getQueryParams(context.request);
    let id = query.id;

    if (!id) {
      const body = await context.request.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return jsonResponse({ success: false, error: 'ID responden wajib diisi' }, 400);
    }

    await db.delete(respondents).where(eq(respondents.id, id));

    return jsonResponse({ 
      success: true, 
      message: 'Responden berhasil dihapus' 
    });
  } catch (error) {
    console.error('SERVER ERROR (Delete Respondent):', error);
    return errorResponse(error);
  }
}

export async function onRequestDelete(context) {
  return handleDelete(context);
}

export async function onRequestPost(context) {
  return handleDelete(context);
}
