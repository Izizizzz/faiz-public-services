import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { contrast, TOKENS, PAGES, CONTRAST_PAIRS, audit } from '../scripts/rules.mjs';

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

function fixture(pages, { register = '| ID | halaman |\n| --- | --- |\n' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fps-'));
  const siteDir = path.join(root, 'site');
  const docsDir = path.join(root, 'docs');
  fs.mkdirSync(siteDir, { recursive: true });
  fs.mkdirSync(docsDir, { recursive: true });
  for (const [file, body] of Object.entries(pages)) {
    fs.writeFileSync(path.join(siteDir, file), body);
  }
  fs.writeFileSync(path.join(docsDir, 'legal-register.md'), register);
  return { siteDir, docsDir };
}

const rulesOf = (f) => new Set(f.findings.map((x) => x.rule));

// R4 also fires for a *missing* required fact, so asserting on the rule id alone makes a
// bare fixture look dirty for the wrong reason. Always assert on the specific message.
const claimFindings = (f) => f.findings.filter((x) => x.rule === 'R4' && x.message.includes('klaim'));

test('R4 respects a clause-scoped negation but not a distant one', () => {
  // The site's own disclaimer says "Tidak ada nomor rekening", which a 30-char adjacent
  // window missed. Guard both directions so the fix cannot regress.
  const negated = fixture({ 'index.html': '<html lang="id"><p>Tidak ada nomor rekening atau kode QRIS di situs ini.</p></html>' });
  assert.equal(claimFindings(audit(negated)).length, 0);

  const distant = fixture({ 'index.html': '<html lang="id"><p>Tidak apa-apa. Saya punya NIB resmi.</p></html>' });
  assert.ok(claimFindings(audit(distant)).some((x) => x.message.includes('NIB')));
});

test('R10 fires on placeholder copy', () => {
  const { siteDir, docsDir } = fixture({
    'index.html': '<html lang="id"><h1>x</h1><p>Isi halaman ini menyusul.</p></html>',
  });
  assert.ok(rulesOf(audit({ siteDir, docsDir })).has('R10'));
});

test('R4 fires on an entity overclaim and spares a negated one', () => {
  const dirty = fixture({ 'index.html': '<html lang="id"><p>Kami terdaftar dengan NIB 123.</p></html>' });
  const dirtyClaims = claimFindings(audit(dirty)).map((x) => x.message).join(' ');
  assert.ok(dirtyClaims.includes('klaim NIB'));
  assert.ok(dirtyClaims.includes('klaim terdaftar'));

  const clean = fixture({ 'index.html': '<html lang="id"><p>Kami tidak terdaftar dan bukan berbadan hukum.</p></html>' });
  assert.equal(claimFindings(audit(clean)).length, 0);
});

test('R3 fires on Yayasan outside the disclaimer, not inside it', () => {
  const outside = fixture({ 'index.html': '<html lang="id"><p>Yayasan Faiz.</p></html>' });
  assert.ok(rulesOf(audit(outside)).has('R3'));

  const inside = fixture({
    'statement.html': '<html lang="id"><p data-role="legal-entity-disclaimer">Bukan Yayasan.</p></html>',
  });
  assert.ok(!rulesOf(audit(inside)).has('R3'));
});

test('R6 catches a missing stylesheet whether the path is relative or absolute', () => {
  // The site was authored with href="/styles.css", which resolves to file:///styles.css when
  // the page is opened from disk: the CSS silently failed to load and the audit passed,
  // because the asset check only matched root-absolute paths. Guard both forms.
  for (const href of ['styles.css', '/styles.css']) {
    const f = fixture({
      'index.html': `<html lang="id"><head><link rel="stylesheet" href="${href}"></head><body><h1>x</h1></body></html>`,
    });
    const msgs = audit(f).findings.filter((x) => x.rule === 'R6').map((x) => x.message);
    assert.ok(
      msgs.some((m) => m.includes('aset lokal hilang') && m.includes('styles.css')),
      `missing asset not reported for href="${href}"`
    );
  }
});

test('R6 stays quiet when the asset exists', () => {
  const f = fixture({
    'index.html': '<html lang="id"><head><link rel="stylesheet" href="styles.css"></head><body><h1>x</h1></body></html>',
  });
  fs.writeFileSync(path.join(f.siteDir, 'styles.css'), 'body{}');
  const msgs = audit(f).findings.filter((x) => x.rule === 'R6' && x.message.includes('aset lokal'));
  assert.equal(msgs.length, 0);
});

test('R8 fires on a changed token', () => {
  const f = fixture({ 'index.html': '<html lang="id"><h1>x</h1></html>' });
  fs.writeFileSync(
    path.join(f.siteDir, 'styles.css'),
    ':root{color-scheme:light;--paper:#ffffff;--ink:#000;--ink-soft:#444;--stamp:#8c2f1e;--rule:#ccc;--mark:#eee;}@media print{}'
  );
  const msgs = audit(f).findings.filter((x) => x.rule === 'R8').map((x) => x.message);
  assert.ok(msgs.some((m) => m.includes('--paper')), 'expected a token mismatch finding');
});

test('R8 fires when the print sheet is missing', () => {
  const f = fixture({ 'index.html': '<html lang="id"><h1>x</h1></html>' });
  // Correct tokens, but no @media print block.
  fs.writeFileSync(
    path.join(f.siteDir, 'styles.css'),
    ':root{color-scheme:light;--paper:#f6f4ee;--ink:#16181c;--ink-soft:#4a4e57;--stamp:#8c2f1e;--rule:#cfc9ba;--mark:#ebe6d8;}'
  );
  const msgs = audit(f).findings.filter((x) => x.rule === 'R8').map((x) => x.message);
  assert.ok(msgs.some((m) => m.includes('@media print')), 'expected the print-sheet finding');
});
