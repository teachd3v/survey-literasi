-- Cloudflare D1 Schema for Survey Literasi

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS respondents (
  id TEXT PRIMARY KEY,
  survey_type TEXT NOT NULL,
  lingkup TEXT NOT NULL,
  nama TEXT NOT NULL,
  kabupaten TEXT,
  desa TEXT,
  sekolah TEXT,
  tbm TEXT,
  rt TEXT,
  rw TEXT,
  no_tbm TEXT DEFAULT 'Tidak pernah',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  respondent_id TEXT REFERENCES respondents(id) ON DELETE CASCADE,
  question_code TEXT NOT NULL,
  value INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS results (
  respondent_id TEXT PRIMARY KEY REFERENCES respondents(id) ON DELETE CASCADE,
  total_score REAL,
  weighted_avg REAL,
  category TEXT
);

CREATE INDEX IF NOT EXISTS idx_respondents_survey_type ON respondents(survey_type);
CREATE INDEX IF NOT EXISTS idx_respondents_lingkup ON respondents(lingkup);
CREATE INDEX IF NOT EXISTS idx_answers_respondent_id ON answers(respondent_id);
CREATE INDEX IF NOT EXISTS idx_results_respondent_id ON results(respondent_id);
