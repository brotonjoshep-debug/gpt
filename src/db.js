import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import 'dotenv/config';

const dbPath = process.env.DB_PATH || './data/auth.sqlite';
const resolvedPath = path.resolve(dbPath);
fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

export const db = new Database(resolvedPath);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

export const findUserByEmail = db.prepare(
  'SELECT id, email, password_hash FROM users WHERE email = ?'
);
export const findUserById = db.prepare(
  'SELECT id, email, created_at FROM users WHERE id = ?'
);
export const createUser = db.prepare(
  'INSERT INTO users (email, password_hash) VALUES (?, ?)'
);
