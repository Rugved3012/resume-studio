import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Embedded SQLite database (Node's built-in driver, no native add-ons).
 * Location: DATABASE_PATH, default ./data/resume-studio.db. Host it on a persistent disk in production.
 */
const DB_PATH = resolve(process.env.DATABASE_PATH || 'data/resume-studio.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS subscriptions (
    user_id                  TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    razorpay_subscription_id TEXT NOT NULL UNIQUE,
    status                   TEXT NOT NULL,
    current_end              INTEGER,
    cancel_at_cycle_end      INTEGER NOT NULL DEFAULT 0,
    updated_at               INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS webhook_events (
    id          TEXT PRIMARY KEY,
    event       TEXT NOT NULL,
    received_at INTEGER NOT NULL
  );
`);

export const nowSec = () => Math.floor(Date.now() / 1000);

/** Removes expired sessions; called opportunistically. */
export function pruneSessions(): void {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowSec());
}

console.log(`[db] ${DB_PATH}`);
