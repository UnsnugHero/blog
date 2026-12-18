import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../lib/markdown.js';

describe('renderMarkdown', () => {
  test('renders headings, links and lists', () => {
    const html = renderMarkdown('## Title\n\n- one\n- [two](https://example.com)');
    assert.match(html, /<h2>Title<\/h2>/);
    assert.match(html, /<li>one<\/li>/);
    assert.match(html, /<a href="https:\/\/example.com">two<\/a>/);
  });

  test('strips script tags', () => {
    assert.doesNotMatch(renderMarkdown('Hi\n\n<script>alert(1)</script>'), /script|alert/);
  });

  test('strips event handler attributes', () => {
    assert.equal(renderMarkdown('<b onclick="x()">bold</b>').trim(), '<p><b>bold</b></p>');
  });

  test('strips javascript: links', () => {
    assert.doesNotMatch(renderMarkdown('[x](javascript:alert(1))'), /javascript/);
  });

  test('strips images', () => {
    assert.doesNotMatch(renderMarkdown('![alt](https://example.com/a.png)'), /<img/);
  });

  test('treats an empty body as empty', () => {
    assert.equal(renderMarkdown(''), '');
  });
});
