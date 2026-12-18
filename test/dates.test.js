import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate } from '../lib/dates.js';

describe('formatDate', () => {
  test('formats as day, month name and year', () => {
    assert.equal(formatDate('2026-03-05T15:00:00.000Z'), '5 March 2026');
  });

  test('uses the New York date in winter, not the UTC date', () => {
    // 22:00 on 17 December in New York is 03:00 on the 18th in UTC
    assert.equal(formatDate('2026-12-18T03:00:00.000Z'), '17 December 2026');
  });

  test('uses the New York date in summer, not the UTC date', () => {
    // 23:30 on 3 July in New York is 03:30 on the 4th in UTC
    assert.equal(formatDate('2026-07-04T03:30:00.000Z'), '3 July 2026');
  });

  test('switches day at New York midnight', () => {
    assert.equal(formatDate('2026-12-18T05:00:00.000Z'), '18 December 2026');
  });
});
