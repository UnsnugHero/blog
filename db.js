import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// DB_PATH lets tests use ':memory:'; defaults to data/blog.db next to this file (decisions.md D17)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH ?? path.join(__dirname, 'data', 'blog.db');
if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });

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

// Lets the homepage read published essays already in date order (decisions.md D16)
db.exec(`CREATE INDEX IF NOT EXISTS essays_status_published_at ON essays (status, published_at)`);

const nowIso = () => new Date().toISOString();

// LIMIT -1 is SQLite for "no limit", so omitting paging returns every row
const paging = ({ limit = -1, offset = 0 } = {}) => ({ limit, offset });

// Public: published essays only; drafts never reach public pages (decisions.md D4)

// List columns only, no body (decisions.md D16)
const getPublishedEssaysStmt = db.prepare(`
  SELECT id, title, published_at, edited_at FROM essays
  WHERE status = 'published'
  ORDER BY published_at DESC, id DESC
  LIMIT @limit OFFSET @offset
`);
export function getPublishedEssays(page) {
  return getPublishedEssaysStmt.all(paging(page));
}

const countPublishedEssaysStmt = db.prepare(`SELECT COUNT(*) FROM essays WHERE status = 'published'`).pluck();
export function countPublishedEssays() {
  return countPublishedEssaysStmt.get();
}

const getPublishedEssayByIdStmt = db.prepare(`SELECT * FROM essays WHERE id = ? AND status = 'published'`);
export function getPublishedEssayById(id) {
  return getPublishedEssayByIdStmt.get(id);
}

// Admin: any status. Writes return true if a row changed, false if the essay is missing or already in that state

// List columns only, no body (decisions.md D16)
const getAllEssaysStmt = db.prepare(`
  SELECT id, title, status, created_at, published_at, edited_at FROM essays
  ORDER BY created_at DESC, id DESC
  LIMIT @limit OFFSET @offset
`);
export function getAllEssays(page) {
  return getAllEssaysStmt.all(paging(page));
}

const countAllEssaysStmt = db.prepare(`SELECT COUNT(*) FROM essays`).pluck();
export function countAllEssays() {
  return countAllEssaysStmt.get();
}

const getEssayByIdStmt = db.prepare(`SELECT * FROM essays WHERE id = ?`);
export function getEssayById(id) {
  return getEssayByIdStmt.get(id);
}

// Returns the new essay's id
const createEssayStmt = db.prepare(`
  INSERT INTO essays (title, body, status, created_at, published_at)
  VALUES (@title, @body, @status, @now, CASE WHEN @status = 'published' THEN @now END)
`);
export function createEssay({ title, body, status = 'draft' }, now = nowIso()) {
  return Number(createEssayStmt.run({ title, body, status, now }).lastInsertRowid);
}

// edited_at only changes when the essay is already published (decisions.md D4)
const updateEssayStmt = db.prepare(`
  UPDATE essays
  SET title = @title, body = @body,
      edited_at = CASE WHEN status = 'published' THEN @now ELSE edited_at END
  WHERE id = @id
`);
export function updateEssay(id, { title, body }, now = nowIso()) {
  return updateEssayStmt.run({ id, title, body, now }).changes > 0;
}

// COALESCE keeps the first published_at when an essay is published again (decisions.md D4)
const publishEssayStmt = db.prepare(`
  UPDATE essays SET status = 'published', published_at = COALESCE(published_at, @now)
  WHERE id = @id AND status = 'draft'
`);
export function publishEssay(id, now = nowIso()) {
  return publishEssayStmt.run({ id, now }).changes > 0;
}

const unpublishEssayStmt = db.prepare(`UPDATE essays SET status = 'draft' WHERE id = ? AND status = 'published'`);
export function unpublishEssay(id) {
  return unpublishEssayStmt.run(id).changes > 0;
}

const deleteEssayStmt = db.prepare(`DELETE FROM essays WHERE id = ?`);
export function deleteEssay(id) {
  return deleteEssayStmt.run(id).changes > 0;
}
