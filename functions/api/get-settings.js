import { getDb, jsonResponse, errorResponse } from './_db.js';
import { settings } from '../../src/db/schema.js';

export async function onRequestGet(context) {
  try {
    const db = getDb(context.env);
    const rows = await db.select().from(settings);

    // Map rows to a key-value object
    const config = {};
    rows.forEach(row => {
      config[row.key] = row.value;
    });

    // Default values if not set in DB
    if (config['survey_literasi_open'] === undefined) {
      config['survey_literasi_open'] = 'true';
    }
    if (config['survey_minatbaca_open'] === undefined) {
      config['survey_minatbaca_open'] = 'true';
    }

    return jsonResponse(config);
  } catch (error) {
    console.error('SERVER ERROR (Get Settings):', error);
    return errorResponse(error);
  }
}
