import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// In-memory DB, set before app.js loads db.js
process.env.DB_PATH = ':memory:';
const db = await import('../db.js');
const { default: app } = await import('../app.js');

let server;
let base;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

// Each test starts from an empty table
beforeEach(() => {
  for (const { id } of db.getAllEssays()) db.deleteEssay(id);
});

const get = (path) => fetch(base + path, { redirect: 'manual' });
const day = (n) => new Date(Date.UTC(2026, 0, n, 12)).toISOString();
const publish = (title, n, body = 'Body') => db.createEssay({ title, body, status: 'published' }, day(n));

describe('home page', () => {
  test('shows an empty state when nothing is published', async () => {
    db.createEssay({ title: 'Secret draft', body: 'x' });
    const res = await get('/');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /No essays yet/);
    assert.doesNotMatch(html, /Secret draft/);
  });

  test('lists published essays newest first, with links and dates', async () => {
    const older = publish('Older essay', 1);
    publish('Newer essay', 2);
    db.createEssay({ title: 'Secret draft', body: 'x' });
    const html = await (await get('/')).text();
    assert.ok(html.indexOf('Newer essay') < html.indexOf('Older essay'));
    assert.match(html, new RegExp(`href="/essays/${older}/older-essay"`));
    assert.match(html, /<time datetime="2026-01-01T12:00:00.000Z">1 January 2026<\/time>/);
    assert.doesNotMatch(html, /Secret draft/);
    assert.doesNotMatch(html, /Older<\/a>|Newer<\/a>/);
  });

  test('pages through 20 essays at a time', async () => {
    for (let n = 1; n <= 21; n++) publish(`Essay number ${n}`, n);
    const first = await (await get('/')).text();
    assert.match(first, /href="\/\?page=2">Older/);
    assert.doesNotMatch(first, /Essay number 1</);

    const second = await get('/?page=2');
    assert.equal(second.status, 200);
    const html = await second.text();
    assert.match(html, /Essay number 1</);
    assert.match(html, /href="\/">Newer/);
    assert.doesNotMatch(html, /Older/);
  });

  test('answers 404 for a page past the last or a page that is not a positive number', async () => {
    publish('Only essay', 1);
    for (const path of ['/?page=2', '/?page=0', '/?page=x', '/?page=1.5', '/?page=-1']) {
      assert.equal((await get(path)).status, 404, path);
    }
  });
});

describe('essay page', () => {
  test('renders a published essay with its Markdown body', async () => {
    const id = publish('Why I Like Rain', 3, '# Rain\n\nIt is *nice*.');
    const res = await get(`/essays/${id}/why-i-like-rain`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<h1>Why I Like Rain<\/h1>/);
    assert.match(html, /<em>nice<\/em>/);
    assert.match(html, /3 January 2026/);
    assert.doesNotMatch(html, /Updated/);
  });

  test('shows the updated date once a published essay is edited', async () => {
    const id = publish('Edited essay', 1);
    db.updateEssay(id, { title: 'Edited essay', body: 'New' }, day(5));
    const html = await (await get(`/essays/${id}/edited-essay`)).text();
    assert.match(html, /Updated <time datetime="2026-01-05T12:00:00.000Z">5 January 2026<\/time>/);
  });

  test('redirects a wrong or missing slug to the current URL with a 301', async () => {
    const id = publish('Current title', 1);
    for (const path of [`/essays/${id}`, `/essays/${id}/old-title`]) {
      const res = await get(path);
      assert.equal(res.status, 301, path);
      assert.equal(res.headers.get('location'), `/essays/${id}/current-title`);
    }
  });

  test('answers 404 for drafts, missing ids and ids that are not numbers', async () => {
    const draft = db.createEssay({ title: 'Draft', body: 'x' });
    for (const path of [`/essays/${draft}/draft`, `/essays/${draft}`, '/essays/999/x', '/essays/abc', '/essays/1e3/x']) {
      assert.equal((await get(path)).status, 404, path);
    }
  });

  test('never sends a script from the essay body', async () => {
    const id = publish('Script test', 1, 'Hello <script>alert(1)</script> <a href="javascript:alert(1)" onclick="x()">link</a>');
    const html = await (await get(`/essays/${id}/script-test`)).text();
    assert.doesNotMatch(html, /<script|javascript:|onclick/);
  });

  test('escapes HTML in titles', async () => {
    const id = publish('<b>Bold</b> claim', 1);
    const html = await (await get(`/essays/${id}/b-bold-b-claim`)).text();
    assert.match(html, /&lt;b&gt;Bold&lt;\/b&gt; claim/);
  });
});

describe('about page', () => {
  test('renders content/about.md as HTML', async () => {
    const { readFileSync } = await import('node:fs');
    const { renderMarkdown } = await import('../lib/markdown.js');
    const expected = renderMarkdown(readFileSync(new URL('../content/about.md', import.meta.url), 'utf8'));
    const res = await get('/about');
    assert.equal(res.status, 200);
    assert.ok((await res.text()).includes(expected));
  });

  test('is linked from the home and essay pages', async () => {
    const id = publish('Linked essay', 1);
    for (const path of ['/', `/essays/${id}/linked-essay`]) {
      assert.match(await (await get(path)).text(), /href="\/about"/, path);
    }
  });
});
