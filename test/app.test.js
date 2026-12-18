import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';

// In-memory DB, set before app.js loads db.js
process.env.DB_PATH = ':memory:';
const { default: app } = await import('../app.js');

let server;
let base;

// Random free port, so tests never clash with a running dev server
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

describe('app skeleton', () => {
  test('renders the homepage as HTML', async () => {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.match(await res.text(), /No essays yet/);
  });

  test('answers unknown paths with a 404 page', async () => {
    const res = await fetch(`${base}/nope`);
    assert.equal(res.status, 404);
    assert.match(await res.text(), /Not found/);
  });

  test('trusts exactly one proxy hop', () => {
    assert.equal(app.get('trust proxy'), 1);
  });
});
