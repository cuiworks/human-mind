import Database from "better-sqlite3";
import { drizzle, BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import * as schema from "./schema";
import { runMigrations } from "./migrate";
import { seedPhenomena } from "./seed";

export type AppDatabase = BetterSQLite3Database<typeof schema>;

let cachedSqlite: Database.Database | null = null;
let cachedDb: AppDatabase | null = null;
let cachedDbPath: string | null = null;

export function getDb(customPath?: string): AppDatabase {
  const dbPath =
    customPath ?? process.env.DATABASE_PATH ?? "./data/mind-gym.db";

  if (cachedDb && cachedDbPath === dbPath) {
    return cachedDb;
  }

  if (dbPath !== ":memory:") {
    const dir = path.dirname(path.resolve(dbPath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  runMigrations(sqlite);

  const db = drizzle(sqlite, { schema });
  seedPhenomena(db);

  cachedSqlite = sqlite;
  cachedDb = db;
  cachedDbPath = dbPath;

  return db;
}

export function createTestDb(): { db: AppDatabase; sqlite: Database.Database } {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  runMigrations(sqlite);
  const db = drizzle(sqlite, { schema });
  seedPhenomena(db);
  return { db, sqlite };
}

export function closeDb(): void {
  if (cachedSqlite) {
    cachedSqlite.close();
    cachedSqlite = null;
    cachedDb = null;
    cachedDbPath = null;
  }
}
