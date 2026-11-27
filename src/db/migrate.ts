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

    CREATE TABLE IF NOT EXISTS phenomena (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      title TEXT NOT NULL,
      background TEXT NOT NULL,
      hidden_json TEXT NOT NULL,
      verify_hints_json TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'seed',
      used_at INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      phenomenon_id TEXT NOT NULL REFERENCES phenomena(id),
      stage INTEGER NOT NULL DEFAULT 2,
      status TEXT NOT NULL DEFAULT 'active',
      stage_ready INTEGER NOT NULL DEFAULT 0,
      stage_ready_reason TEXT NOT NULL DEFAULT '',
      unverified_assumptions_json TEXT NOT NULL DEFAULT '[]',
      skipped_stages_json TEXT NOT NULL DEFAULT '[]',
      started_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      completed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      stage INTEGER NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ideas (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      target_domain TEXT NOT NULL,
      is_software_or_ai INTEGER NOT NULL DEFAULT 0,
      mechanism_borrowed TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blind_spot_observations (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      message_id TEXT,
      tag TEXT NOT NULL,
      evidence TEXT NOT NULL,
      confidence REAL NOT NULL DEFAULT 0.7,
      user_verdict TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evaluations (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
      breadth INTEGER NOT NULL,
      abstraction INTEGER NOT NULL,
      connection INTEGER NOT NULL,
      novelty INTEGER NOT NULL,
      need_authenticity INTEGER NOT NULL,
      rationale_json TEXT NOT NULL,
      improvements_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS validation_tasks (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      questions_json TEXT NOT NULL DEFAULT '[]',
      findings TEXT NOT NULL DEFAULT '',
      coach_review TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_ideas_session ON ideas(session_id);
    CREATE INDEX IF NOT EXISTS idx_blindspots_session ON blind_spot_observations(session_id);
    CREATE INDEX IF NOT EXISTS idx_blindspots_tag ON blind_spot_observations(tag);
    CREATE INDEX IF NOT EXISTS idx_tasks_session ON validation_tasks(session_id);
  `);

  // Ensure default single-user profile row exists
  sqlite
    .prepare(
      `INSERT OR IGNORE INTO user_profile (id, occupation, industry, familiar_domains, notes, onboarded, updated_at)
       VALUES (1, '', '', '[]', '', 0, ?)`
    )
    .run(Date.now());
}
