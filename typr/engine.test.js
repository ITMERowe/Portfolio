import { test } from 'node:test';
import assert from 'node:assert/strict';
import { msPerChar, chars, cleanText, estimateSeconds, clampInt } from './engine.js';

test('ms per character is 60000 / CPM', () => {
  assert.equal(msPerChar(1200), 50);
  assert.equal(msPerChar(600), 100);
});

test('a surrogate pair counts as one character', () => {
  assert.equal(chars('a😀b').length, 3);
});

test('CRLF becomes one newline, Tab and Enter stay, other controls are removed', () => {
  const r = cleanText('a\r\nb\tc\u0007d\u007f');
  assert.equal(r.text, 'a\nb\tcd');
  assert.equal(r.removed, 2);
});

test('estimate: 170 characters at 1200 CPM is 8 s, never 0 for non-empty text', () => {
  assert.equal(estimateSeconds(170, 1200), 8);
  assert.equal(estimateSeconds(1, 6000), 1);
  assert.equal(estimateSeconds(0, 1200), 0);
});

test('clampInt keeps numbers in range and falls back on junk', () => {
  assert.equal(clampInt('9999', 10, 100, 50), 100);
  assert.equal(clampInt('abc', 10, 100, 50), 50);
  assert.equal(clampInt('12.4', 10, 100, 50), 12);
});
