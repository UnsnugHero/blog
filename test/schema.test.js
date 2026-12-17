import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

// Real files in a temp folder; each load runs in a child process, since db.js opens its DB on import
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-schema-test-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const dbModule = new URL('../db.js', import.meta.url).href;
const loadDb = (dbPath) =>
  spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(dbModule)})`], {
    env: { ...process.env, DB_PATH: dbPath },
    encoding: 'utf8',
  });

test('a new database gets the current schema, version 1 and the index', () => {
  const file = path.join(tmp, 'new.db');
  assert.equal(loadDb(file).status, 0);

  const db = new Database(file, { readonly: true });
  const columns = db.prepare(`PRAGMA table_info(essays)`).all().map((c) => c.name);
  const indexes = db.prepare(`PRAGMA index_list(essays)`).all().map((i) => i.name);
  const version = db.pragma('user_version', { simple: true });
  db.close();

  assert.deepEqual(columns, ['id', 'title', 'body', 'status', 'created_at', 'published_at', 'edited_at']);
  assert.ok(indexes.includes('essays_status_published_at'));
  assert.equal(version, 1);
});

test('reopening a current database works', () => {
  const file = path.join(tmp, 'reopen.db');
  assert.equal(loadDb(file).status, 0);
  assert.equal(loadDb(file).status, 0);
});

test('a database with an old schema is rejected with a clear error', () => {
  const file = path.join(tmp, 'old.db');
  const old = new Database(file);
  old.exec(`CREATE TABLE essays (id INTEGER PRIMARY KEY, title TEXT, slug TEXT NOT NULL UNIQUE, body TEXT)`);
  old.close();

  const result = loadDb(file);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /old schema \(version 0, expected 1\)\. Delete it and restart/);
});
