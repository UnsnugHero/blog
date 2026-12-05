// Import from the better-sqlite3 module
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// construct the db file path and ensure the data directory exists
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'blog.db');

// Create a connection to the database
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// Create the essays table if none exists
db.exec(`
  CREATE TABLE IF NOT EXISTS essays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    created_at TEXT NOT NULL,
    published_at TEXT,
    edited_at TEXT
  )
`);

// Prepare SQL statements
const getPublishedEssayBySlugStmt = db.prepare(`SELECT * FROM essays WHERE slug = ? AND status = 'published'`);
const getEssayByIdStmt = db.prepare(`SELECT * FROM essays WHERE id = ?`);
const getAllPublishedEssaysStmt = db.prepare(`SELECT * FROM essays WHERE status = 'published' ORDER BY published_at DESC`);
const insertEssayStmt = db.prepare(`
  INSERT INTO essays (title, slug, body, status, created_at, published_at)
  VALUES (@title, @slug, @body, @status, @created_at, @published_at)
`);

// Inserts a new essay and returns the result (includes lastInsertRowid)
export function createEssay(essay) {
  return insertEssayStmt.run(essay);
}
// Gets a published essay by its slug
export function getPublishedEssayBySlug(slug) {
  return getPublishedEssayBySlugStmt.get(slug);
}

// Gets a single essay by its ID
export function getEssayById(id) {
  return getEssayByIdStmt.get(id);
}

// Gets all published essays to display on the homepage
export function getPublishedEssays() {
  return getAllPublishedEssaysStmt.all();
}
