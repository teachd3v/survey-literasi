import { neon } from '@neondatabase/serverless';
import * as dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set in .env');
  process.exit(1);
}

const sql = neon(url);

async function main() {
  console.log('Connecting to Neon DB...');

  const [settingsCount] = await sql`SELECT COUNT(*)::int AS count FROM settings`;
  const [respondentsCount] = await sql`SELECT COUNT(*)::int AS count FROM respondents`;
  const [answersCount] = await sql`SELECT COUNT(*)::int AS count FROM answers`;
  const [resultsCount] = await sql`SELECT COUNT(*)::int AS count FROM results`;

  console.log('Row counts in Neon DB:');
  console.log(`- settings: ${settingsCount.count}`);
  console.log(`- respondents: ${respondentsCount.count}`);
  console.log(`- answers: ${answersCount.count}`);
  console.log(`- results: ${resultsCount.count}`);

  console.log('Fetching all records...');
  const settingsRows = await sql`SELECT * FROM settings`;
  const respondentsRows = await sql`SELECT * FROM respondents ORDER BY created_at ASC`;
  const answersRows = await sql`SELECT * FROM answers ORDER BY id ASC`;
  const resultsRows = await sql`SELECT * FROM results`;

  const dump = {
    settings: settingsRows,
    respondents: respondentsRows,
    answers: answersRows,
    results: resultsRows,
  };

  const outDir = path.resolve('./migration');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const jsonPath = path.join(outDir, 'neon_dump.json');
  fs.writeFileSync(jsonPath, JSON.stringify(dump, null, 2), 'utf-8');
  console.log(`Successfully dumped data to ${jsonPath}`);

  // Generate D1 compatible SQL script
  generateSql(dump, path.join(outDir, 'seed_d1.sql'));
}

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (val instanceof Date) return `'${val.toISOString()}'`;
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
}

function generateSql(dump, sqlPath) {
  const lines = [];
  lines.push('-- D1 Seed Script generated from Neon DB dump');
  lines.push('PRAGMA foreign_keys = OFF;');
  lines.push('');

  // Settings
  if (dump.settings.length > 0) {
    lines.push('-- Settings');
    for (const row of dump.settings) {
      lines.push(`INSERT OR REPLACE INTO settings ("key", "value") VALUES (${escapeSql(row.key)}, ${escapeSql(row.value)});`);
    }
    lines.push('');
  }

  // Respondents
  if (dump.respondents.length > 0) {
    lines.push('-- Respondents');
    for (const row of dump.respondents) {
      const createdAt = row.created_at ? escapeSql(new Date(row.created_at).toISOString()) : 'CURRENT_TIMESTAMP';
      lines.push(
        `INSERT OR REPLACE INTO respondents (id, survey_type, lingkup, nama, kabupaten, desa, sekolah, tbm, rt, rw, no_tbm, created_at) VALUES (` +
        `${escapeSql(row.id)}, ${escapeSql(row.survey_type)}, ${escapeSql(row.lingkup)}, ${escapeSql(row.nama)}, ` +
        `${escapeSql(row.kabupaten)}, ${escapeSql(row.desa)}, ${escapeSql(row.sekolah)}, ${escapeSql(row.tbm)}, ` +
        `${escapeSql(row.rt)}, ${escapeSql(row.rw)}, ${escapeSql(row.no_tbm)}, ${createdAt});`
      );
    }
    lines.push('');
  }

  // Answers
  if (dump.answers.length > 0) {
    lines.push('-- Answers');
    for (const row of dump.answers) {
      lines.push(
        `INSERT OR REPLACE INTO answers (id, respondent_id, question_code, value) VALUES (` +
        `${row.id}, ${escapeSql(row.respondent_id)}, ${escapeSql(row.question_code)}, ${row.value});`
      );
    }
    lines.push('');
  }

  // Results
  if (dump.results.length > 0) {
    lines.push('-- Results');
    for (const row of dump.results) {
      lines.push(
        `INSERT OR REPLACE INTO results (respondent_id, total_score, weighted_avg, category) VALUES (` +
        `${escapeSql(row.respondent_id)}, ${escapeSql(row.total_score)}, ${escapeSql(row.weighted_avg)}, ${escapeSql(row.category)});`
      );
    }
    lines.push('');
  }

  lines.push('PRAGMA foreign_keys = ON;');
  fs.writeFileSync(sqlPath, lines.join('\n'), 'utf-8');
  console.log(`Successfully generated D1 SQL seed script to ${sqlPath}`);
}

main().catch(err => {
  console.error('Error dumping Neon DB:', err);
  process.exit(1);
});
