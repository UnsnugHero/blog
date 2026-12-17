import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';

// Own file, so the lists start from an empty in-memory DB
process.env.DB_PATH = ':memory:';
const db = await import('../db.js');

const day = (n) => `2026-01-${String(n).padStart(2, '0')}T00:00:00.000Z`;

let ids;
before(() => {
  // Five essays created on days 1-5; 1, 3 and 5 published on days 11, 13 and 15
  ids = [1, 2, 3, 4, 5].map((n) => {
    const id = db.createEssay({ title: `Essay ${n}`, body: 'Body' }, day(n));
    if (n % 2 === 1) db.publishEssay(id, day(10 + n));
    return id;
  });
});

describe('getPublishedEssays', () => {
  test('returns published essays, newest published_at first', () => {
    assert.deepEqual(db.getPublishedEssays().map((e) => e.title), ['Essay 5', 'Essay 3', 'Essay 1']);
  });

  test('returns list columns only, no body', () => {
    assert.deepEqual(Object.keys(db.getPublishedEssays()[0]).sort(), ['edited_at', 'id', 'published_at', 'title']);
  });

  test('pages with limit and offset', () => {
    assert.deepEqual(db.getPublishedEssays({ limit: 2 }).map((e) => e.title), ['Essay 5', 'Essay 3']);
    assert.deepEqual(db.getPublishedEssays({ limit: 2, offset: 2 }).map((e) => e.title), ['Essay 1']);
    assert.deepEqual(db.getPublishedEssays({ limit: 2, offset: 4 }), []);
  });

  test('countPublishedEssays counts published essays only', () => {
    assert.equal(db.countPublishedEssays(), 3);
  });
});

describe('getAllEssays', () => {
  test('returns every essay, newest created_at first, without bodies', () => {
    const all = db.getAllEssays();
    assert.deepEqual(all.map((e) => e.id), [...ids].reverse());
    assert.ok(all.every((e) => !('body' in e)));
    assert.deepEqual([...new Set(all.map((e) => e.status))].sort(), ['draft', 'published']);
  });

  test('pages with limit and offset', () => {
    assert.deepEqual(db.getAllEssays({ limit: 2, offset: 1 }).map((e) => e.title), ['Essay 4', 'Essay 3']);
  });

  test('countAllEssays counts every status', () => {
    assert.equal(db.countAllEssays(), 5);
  });
});
