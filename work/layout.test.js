import test from 'node:test';
import assert from 'node:assert/strict';
import { gridLayout, GAP } from './layout.js';

test('wide: three columns inside equal gutters', () => {
  const { gutter, cols, rects } = gridLayout(4, 1280);
  assert.equal(cols, 3);
  assert.ok(Math.abs(rects[2].x + rects[2].w - (1280 - gutter)) < 1e-6);
  assert.equal(rects[3].x, rects[0].x);
  assert.ok(rects[3].y > rects[0].y + rects[0].h + GAP);
});
test('narrow: one column', () => {
  assert.equal(gridLayout(2, 375).cols, 1);
});
