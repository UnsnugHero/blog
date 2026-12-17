import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

// In-memory DB, set before db.js loads; each test file runs in its own process
process.env.DB_PATH = ':memory:';
const db = await import('../db.js');

const T1 = '2026-01-01T00:00:00.000Z';
const T2 = '2026-02-01T00:00:00.000Z';
const T3 = '2026-03-01T00:00:00.000Z';

const draft = (title = 'A draft') => db.createEssay({ title, body: 'Body' }, T1);
const published = (title = 'A published essay') => db.createEssay({ title, body: 'Body', status: 'published' }, T1);

describe('public queries never return drafts', () => {
  test('getPublishedEssayById returns undefined for a draft', () => {
    assert.equal(db.getPublishedEssayById(draft()), undefined);
  });

  test('getPublishedEssays leaves drafts out', () => {
    const id = draft();
    assert.ok(!db.getPublishedEssays().some((e) => e.id === id));
  });

  test('getPublishedEssayById returns undefined for a missing id', () => {
    assert.equal(db.getPublishedEssayById(999999), undefined);
  });

  test('getPublishedEssayById returns a published essay with its body', () => {
    const essay = db.getPublishedEssayById(published('Visible'));
    assert.equal(essay.title, 'Visible');
    assert.equal(essay.body, 'Body');
  });
});

describe('createEssay', () => {
  test('a draft gets created_at only, and the new id is returned', () => {
    const id = draft();
    assert.equal(typeof id, 'number');
    const essay = db.getEssayById(id);
    assert.equal(essay.status, 'draft');
    assert.equal(essay.created_at, T1);
    assert.equal(essay.published_at, null);
    assert.equal(essay.edited_at, null);
  });

  test('a published essay also gets published_at', () => {
    const essay = db.getEssayById(published());
    assert.equal(essay.status, 'published');
    assert.equal(essay.published_at, T1);
  });

  test('the database rejects an unknown status', () => {
    assert.throws(() => db.createEssay({ title: 'x', body: 'x', status: 'archived' }), /CHECK constraint/);
  });
});

describe('updateEssay', () => {
  test('editing a draft leaves edited_at empty', () => {
    const id = draft();
    assert.equal(db.updateEssay(id, { title: 'New title', body: 'New body' }, T2), true);
    const essay = db.getEssayById(id);
    assert.equal(essay.title, 'New title');
    assert.equal(essay.body, 'New body');
    assert.equal(essay.edited_at, null);
  });

  test('editing a published essay sets edited_at and keeps published_at', () => {
    const id = published();
    db.updateEssay(id, { title: 'Fixed', body: 'Fixed' }, T2);
    const essay = db.getEssayById(id);
    assert.equal(essay.edited_at, T2);
    assert.equal(essay.published_at, T1);
  });

  test('a missing id returns false', () => {
    assert.equal(db.updateEssay(999999, { title: 'x', body: 'x' }), false);
  });
});

describe('publishEssay and unpublishEssay', () => {
  test('publishing a draft sets the status and published_at', () => {
    const id = draft();
    assert.equal(db.publishEssay(id, T2), true);
    const essay = db.getEssayById(id);
    assert.equal(essay.status, 'published');
    assert.equal(essay.published_at, T2);
  });

  test('publishing an already-published essay changes nothing', () => {
    const id = published();
    assert.equal(db.publishEssay(id, T2), false);
    assert.equal(db.getEssayById(id).published_at, T1);
  });

  test('publishing again after unpublishing keeps the first published_at', () => {
    const id = published();
    db.unpublishEssay(id);
    db.publishEssay(id, T3);
    assert.equal(db.getEssayById(id).published_at, T1);
  });

  test('unpublishing hides the essay from both public queries', () => {
    const id = published();
    assert.equal(db.unpublishEssay(id), true);
    assert.equal(db.getPublishedEssayById(id), undefined);
    assert.ok(!db.getPublishedEssays().some((e) => e.id === id));
  });

  test('unpublishing a draft or a missing id returns false', () => {
    assert.equal(db.unpublishEssay(draft()), false);
    assert.equal(db.unpublishEssay(999999), false);
    assert.equal(db.publishEssay(999999), false);
  });
});

describe('deleteEssay', () => {
  test('removes the essay; a missing id returns false', () => {
    const id = draft();
    assert.equal(db.deleteEssay(id), true);
    assert.equal(db.getEssayById(id), undefined);
    assert.equal(db.deleteEssay(id), false);
  });

  test('a deleted essay id is never reused, even when it was the highest', () => {
    const id = draft();
    db.deleteEssay(id);
    assert.ok(draft() > id);
  });
});
