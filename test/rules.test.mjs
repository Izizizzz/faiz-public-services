import test from 'node:test';
import assert from 'node:assert/strict';
import { contrast, TOKENS, PAGES, CONTRAST_PAIRS } from '../scripts/rules.mjs';

test('PAGES has seven entries with unique slugs', () => {
  assert.equal(PAGES.length, 7);
  const slugs = PAGES.map((p) => p.slug);
  assert.equal(new Set(slugs).size, 7);
  assert.equal(slugs[0], '');
});

test('contrast computes WCAG ratios', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(Math.round(contrast('#ffffff', '#ffffff')), 1);
});

test('every declared pair clears its floor', () => {
  for (const [fg, bg, min] of CONTRAST_PAIRS) {
    const r = contrast(TOKENS[fg], TOKENS[bg]);
    assert.ok(r >= min, `${fg} on ${bg} = ${r.toFixed(2)}, needs ${min}`);
  }
});
