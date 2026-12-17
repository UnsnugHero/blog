import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, essayPath } from '../lib/slug.js';

describe('slugify', () => {
  test('lowercases the title and joins words with hyphens', () => {
    assert.equal(slugify('Why I Like Rain'), 'why-i-like-rain');
    assert.equal(slugify('Top 10 Tips'), 'top-10-tips');
  });

  test('keeps only the first 5 words', () => {
    assert.equal(slugify('Why I Like Rain On Tuesday Mornings'), 'why-i-like-rain-on');
  });

  test('turns accented letters into plain letters', () => {
    assert.equal(slugify('Ünïcödé Tëst'), 'unicode-test');
  });

  test('treats punctuation and repeated spaces as word breaks', () => {
    assert.equal(slugify("Café au lait, s'il vous plaît!"), 'cafe-au-lait-s-il');
    assert.equal(slugify('  --Hello   World--  '), 'hello-world');
  });

  test('falls back to "untitled" when no letters or digits remain', () => {
    for (const title of ['', '!!!', '雨が好き', null]) assert.equal(slugify(title), 'untitled', JSON.stringify(title));
  });
});

describe('essayPath', () => {
  test('builds /essays/<id>/<slug>', () => {
    assert.equal(essayPath({ id: 42, title: 'Why I Like Rain' }), '/essays/42/why-i-like-rain');
  });

  test('follows the current title, so a retitled essay keeps its id with a new slug', () => {
    assert.equal(essayPath({ id: 42, title: 'Why I Love Rain' }), '/essays/42/why-i-love-rain');
  });
});
