import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../../src/db/schema.js';
import { eq, gte, lt, and, like } from 'drizzle-orm';

let dbCache = null;

export function getDb(env) {
  if (!env || !env.DB) {
    throw new Error('D1 database binding (DB) is missing. Please check your wrangler configuration or Cloudflare bindings.');
  }
  // Return drizzle instance bound to D1
  return drizzle(env.DB, { schema });
}

export function buildExactSurveyTypeWhere(column, value) {
  if (!value || value.trim() === '') return null;
  return eq(column, value.trim().toLowerCase());
}

export function buildExactLingkupWhere(column, value) {
  if (!value || value.trim() === '' || value.trim().toLowerCase() === 'all') return null;
  return eq(column, value.trim().replace(/\s+/g, ' ').toUpperCase());
}

export function buildFuzzyWhere(column, value) {
  if (!value || value.trim() === '') return null;
  const fuzzy = '%' + value.trim().replace(/[^a-zA-Z0-9]/g, '%') + '%';
  return like(column, fuzzy);
}

/**
 * Filter berdasarkan Fase Pengukuran:
 * - 'baseline': Mei - Juni 2026 (2026-05 & 2026-06)
 * - 'endline' : November 2026 (2026-11)
 * - 'all' / kosong : Semua data
 */
export function buildPhaseWhere(column, phase) {
  if (!phase || phase === 'all') return null;
  const p = phase.trim().toLowerCase();
  if (p === 'baseline') {
    return and(gte(column, '2026-05-01'), lt(column, '2026-07-01'));
  }
  if (p === 'endline') {
    return and(gte(column, '2026-11-01'), lt(column, '2026-12-01'));
  }
  return null;
}

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}

export function errorResponse(error, status = 500) {
  const message = error?.cause?.message || error?.message || String(error);
  return jsonResponse({
    success: false,
    error: message,
  }, status);
}

export function getQueryParams(request) {
  const url = new URL(request.url);
  const params = {};
  for (const [key, value] of url.searchParams.entries()) {
    params[key] = value;
  }
  return params;
}
