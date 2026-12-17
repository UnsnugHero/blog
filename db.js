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

// Bump when the schema changes; there are no migrations, so old files must be deleted (decisions.md D3)
const SCHEMA_VERSION = 1;

const hasEssaysTable = db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'essays'`).get();
const fileVersion = db.pragma('user_version', { simple: true });

if (!hasEssaysTable) {
  // No slug column: URLs are /essays/:id/:slug with the slug built from the title (decisions.md D7)
  // AUTOINCREMENT so a deleted essay's id, and so its URL, is never reused
  db.transaction(() => {
    db.exec(`
      CREATE TABLE essays (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
        created_at TEXT NOT NULL,
        published_at TEXT,
        edited_at TEXT
      )
    `);
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
  })();
} else if (fileVersion !== SCHEMA_VERSION) {
  throw new Error(
    `Database at ${dbPath} has an old schema (version ${fileVersion}, expected ${SCHEMA_VERSION}). Delete it and restart.`
  );
}

// Prepare SQL statements
const getPublishedEssayByIdStmt = db.prepare(`SELECT * FROM essays WHERE id = ? AND status = 'published'`);
const getEssayByIdStmt = db.prepare(`SELECT * FROM essays WHERE id = ?`);
const getAllPublishedEssaysStmt = db.prepare(`SELECT * FROM essays WHERE status = 'published' ORDER BY published_at DESC`);
const insertEssayStmt = db.prepare(`
  INSERT INTO essays (title, body, status, created_at, published_at)
  VALUES (@title, @body, @status, @created_at, @published_at)
`);

// Inserts a new essay and returns the result (includes lastInsertRowid)
export function createEssay(essay) {
  return insertEssayStmt.run(essay);
}

// Gets an essay by ID only if it is published; drafts never reach public pages (decisions.md D4)
export function getPublishedEssayById(id) {
  return getPublishedEssayByIdStmt.get(id);
}

// Gets a single essay by its ID, any status (admin only)
export function getEssayById(id) {
  return getEssayByIdStmt.get(id);
}

// Gets all published essays to display on the homepage
export function getPublishedEssays() {
  return getAllPublishedEssaysStmt.all();
}
