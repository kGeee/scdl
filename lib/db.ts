import Database from "better-sqlite3";
import { homedir } from "node:os";
import path from "node:path";
import fs from "node:fs";

const DB_DIR = path.join(homedir(), ".scdl");
const DB_PATH = path.join(DB_DIR, "scdl.db");

declare global {
  // eslint-disable-next-line no-var
  var __scdlDb: Database.Database | undefined;
}

function open(): Database.Database {
  if (globalThis.__scdlDb) return globalThis.__scdlDb;
  fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      id           TEXT PRIMARY KEY,
      kind         TEXT NOT NULL,
      label        TEXT NOT NULL,
      cmd          TEXT NOT NULL,
      args_json    TEXT NOT NULL,
      output_dir   TEXT NOT NULL,
      status       TEXT NOT NULL,
      exit_code    INTEGER,
      started_at   INTEGER NOT NULL,
      ended_at     INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_started ON jobs(started_at DESC);

    CREATE TABLE IF NOT EXISTS job_logs (
      id      INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id  TEXT NOT NULL,
      ts      INTEGER NOT NULL,
      stream  TEXT NOT NULL,
      line    TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_logs_job ON job_logs(job_id, id);
  `);
  globalThis.__scdlDb = db;
  return db;
}

export const db = open();

export function dbPath() {
  return DB_PATH;
}
