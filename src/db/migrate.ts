import type Database from "better-sqlite3";

export function runMigrations(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY,
      occupation TEXT NOT NULL DEFAULT '',
      industry TEXT NOT NULL DEFAULT '',
      familiar_domains TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      onboarded INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quiz_questions (
      id TEXT PRIMARY KEY,
      discipline TEXT NOT NULL,
      concept TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'intro',
      scenario TEXT NOT NULL,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_option TEXT NOT NULL,
      explanation_json TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'seed',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quiz_sessions (
      id TEXT PRIMARY KEY,
      mode TEXT NOT NULL DEFAULT 'explore',
      disciplines_json TEXT NOT NULL DEFAULT '[]',
      difficulty TEXT NOT NULL DEFAULT 'mixed',
      total_questions INTEGER NOT NULL,
      current_index INTEGER NOT NULL DEFAULT 0,
      answered_count INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      started_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      completed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS quiz_session_items (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES quiz_sessions(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
      order_index INTEGER NOT NULL,
      selected_option TEXT,
      is_correct INTEGER,
      answered_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS concept_notes (
      question_id TEXT PRIMARY KEY REFERENCES quiz_questions(id) ON DELETE CASCADE,
      bookmarked INTEGER NOT NULL DEFAULT 0,
      mastered INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      correct_attempts INTEGER NOT NULL DEFAULT 0,
      last_selected_option TEXT,
      last_is_correct INTEGER,
      last_answered_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_quiz_questions_discipline ON quiz_questions(discipline);
    CREATE INDEX IF NOT EXISTS idx_quiz_items_session ON quiz_session_items(session_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_quiz_sessions_updated ON quiz_sessions(updated_at);
  `);

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO user_profile (id, occupation, industry, familiar_domains, notes, onboarded, updated_at)
       VALUES (1, '', '', '[]', '', 0, ?)`
    )
    .run(Date.now());
}
