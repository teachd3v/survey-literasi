import { getDb, jsonResponse, errorResponse } from './_db.js';
import { settings } from '../../src/db/schema.js';

export async function onRequestPost(context) {
  try {
    const db = getDb(context.env);
    const body = await context.request.json().catch(() => ({}));
    const { key, value } = body;

    if (!key || value === undefined) {
      return jsonResponse({ success: false, error: 'Key dan Value wajib diisi' }, 400);
    }

    await db.insert(settings)
      .values({ key, value: String(value) })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: String(value) },
      });

    return jsonResponse({ success: true, message: 'Setting berhasil diupdate' });
  } catch (error) {
    console.error('SERVER ERROR (Set Settings):', error);
    return errorResponse(error);
  }
}

export async function onRequestPut(context) {
  return onRequestPost(context);
}
