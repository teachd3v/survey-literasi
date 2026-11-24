import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// Tabel Identitas Responden (Dinamis)
export const respondents = sqliteTable('respondents', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  surveyType: text('survey_type').notNull(), // 'literasi' | 'minatbaca'
  lingkup: text('lingkup').notNull(),
  nama: text('nama').notNull(),
  kabupaten: text('kabupaten'),
  desa: text('desa'),
  sekolah: text('sekolah'),
  tbm: text('tbm'),
  rt: text('rt'),
  rw: text('rw'),
  noTbm: text('no_tbm').default('Tidak pernah'),
  createdAt: text('created_at').default(sql`(CURRENT_TIMESTAMP)`),
});

// Tabel Jawaban Per Item
export const answers = sqliteTable('answers', {
  id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
  respondentId: text('respondent_id').references(() => respondents.id, { onDelete: 'cascade' }),
  questionCode: text('question_code').notNull(),
  value: integer('value').notNull(),
});

// Tabel Hasil Kalkulasi
export const results = sqliteTable('results', {
  respondentId: text('respondent_id').primaryKey().references(() => respondents.id, { onDelete: 'cascade' }),
  totalScore: real('total_score'),
  weightedAvg: real('weighted_avg'),
  category: text('category'),
});

// Tabel Settings/Konfigurasi
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
