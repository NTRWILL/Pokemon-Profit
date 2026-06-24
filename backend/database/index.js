import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const dbPath = join(__dirname, 'app.db');

let db;

export function initializeDatabase() {
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.prepare(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      emailConfirmed INTEGER NOT NULL DEFAULT 0,
      confirmationToken TEXT,
      resetToken TEXT,
      resetTokenExpiresAt TEXT,
      inflationRate REAL NOT NULL DEFAULT 10,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `).run();

  db.prepare(`
    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      name TEXT NOT NULL,
      collection TEXT,
      purchaseDate TEXT NOT NULL,
      purchasePrice REAL NOT NULL,
      currentPrice REAL NOT NULL,
      public INTEGER NOT NULL DEFAULT 0,
      sold INTEGER NOT NULL DEFAULT 0,
      saleDate TEXT,
      salePrice REAL DEFAULT 0,
      image TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
    )
  `).run();
}

export function getDb() {
  if (!db) initializeDatabase();
  return db;
}
