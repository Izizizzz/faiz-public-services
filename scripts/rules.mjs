// scripts/rules.mjs — single source of truth for the site audit.
import fs from 'node:fs';
import path from 'node:path';

export const SITE_ORIGIN = 'https://faiz-public-service.pages.dev';
export const DOC_VERSION = '1.0.0';
export const DOC_EFFECTIVE = '2026-11-13';

export const PAGES = [
  { file: 'index.html', slug: '', nav: 'Beranda' },
  { file: 'piagam.html', slug: 'piagam', nav: 'Piagam' },
  { file: 'layanan.html', slug: 'layanan', nav: 'Layanan' },
  { file: 'statement.html', slug: 'statement', nav: 'Pernyataan' },
  { file: 'tos.html', slug: 'tos', nav: 'Ketentuan Layanan' },
  { file: 'toa.html', slug: 'toa', nav: 'Ketentuan Bantuan' },
  { file: 'privasi.html', slug: 'privasi', nav: 'Privasi' },
];

export const TOKENS = {
  '--paper': '#f6f4ee',
  '--ink': '#16181c',
  '--ink-soft': '#4a4e57',
  '--stamp': '#8c2f1e',
  '--rule': '#cfc9ba',
  '--mark': '#ebe6d8',
};

export const CONTRAST_PAIRS = [
  ['--ink', '--paper', 12],
  ['--ink-soft', '--paper', 4.5],
  ['--stamp', '--paper', 4.5],
  ['--ink', '--mark', 4.5],
  ['--paper', '--stamp', 4.5],
];

const BANNED = [
  [/\bNIB\b/g, 'klaim NIB'],
  [/\bNPWP\b/g, 'klaim NPWP'],
  [/\bAHU[-\s]?\d+/gi, 'nomor registrasi AHU'],
  [/\bKemenkumham\b/gi, 'klaim pengesahan Kemenkumham'],
  [/\bberbadan hukum\b/gi, 'klaim badan hukum'],
  [/\bterdaftar\b/gi, 'klaim terdaftar'],
  [/\bdijamin\b/gi, 'klaim jaminan'],
  [/100\s*%/g, 'klaim persentase'],
  [/\bRp\s?\d/g, 'nominal uang'],
  [/\btransfer\b/gi, 'instruksi transfer'],
  [/\brekening\b/gi, 'nomor rekening'],
  [/\bQRIS\b/gi, 'QRIS'],
];

const BANNED_CHARS = [
  [/[\u2013\u2014]/g, 'tanda pisah en/em'],
  [/[\u2018\u2019\u201C\u201D]/g, 'tanda kutip lengkung'],
];

const THIRD_PARTY = [
  [/<script\b[^>]*\bsrc="https?:/i, 'skrip pihak ketiga'],
  [/<link\b[^>]*rel="stylesheet"[^>]*href="https?:/i, 'stylesheet pihak ketiga'],
  [/@import\s+url\(\s*["']?https?:/i, 'impor CSS pihak ketiga'],
  [/url\(\s*["']?https?:/i, 'aset pihak ketiga'],
];

// A negation must be found in the same clause, not merely adjacent: the disclaimer says
// "Tidak ada nomor rekening", and a 30-character adjacent window missed it, so the real site
// failed its own gate. The window stops at sentence punctuation and newlines, so
// "Tidak apa-apa. Saya punya NIB resmi." is still flagged, as it must be.
const NEGATED = /(bukan|bukanlah|tidak ada|tidak|tanpa|nihil|dilarang)\b[^.!?;\n]{0,56}$/i;

// Every page must carry these literally, so no page can quietly contradict another.
export const REQUIRED_FACTS = [
  ['tidak menerima uang', ['index.html', 'layanan.html', 'tos.html', 'toa.html']],
  ['bukan badan hukum', ['index.html', 'statement.html', 'tos.html', 'toa.html']],
  ['faiz.assariy@gmail.com', ['index.html', 'statement.html', 'tos.html', 'toa.html', 'privasi.html']],
];

const PLACEHOLDER = /(menyusul|lorem ipsum|TODO|TBD|PLACEHOLDER|XXX|contoh isi|isi di sini)/i;

export function luminance(hex) {
  const h = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrast(a, b) {
  const l = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (l[0] + 0.05) / (l[1] + 0.05);
}

function read(p) {
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
}

function stripDisclaimers(html) {
  return html.replace(/<p\b[^>]*data-role="legal-entity-disclaimer"[^>]*>[\s\S]*?<\/p>/g, '');
}

function resolveInternal(href) {
  const clean = href.split(/[?#]/)[0];
  if (clean === '' || clean === '/') return 'index.html';
  const rel = clean.replace(/^\//, '');
  return rel.endsWith('.html') ? rel : `${rel}.html`;
}

export function audit({ siteDir, docsDir }) {
  const findings = [];
  const add = (rule, message) => findings.push({ rule, message });

  // R1 — every page exists.
  const pages = new Map();
  for (const p of PAGES) {
    const html = read(path.join(siteDir, p.file));
    if (html === null) add('R1', `halaman hilang: site/${p.file}`);
    else pages.set(p.file, html);
  }
  if (!read(path.join(siteDir, 'styles.css'))) add('R1', 'halaman hilang: site/styles.css');
  if (!read(path.join(siteDir, '_headers'))) add('R1', 'halaman hilang: site/_headers');

  const expectedNav = PAGES.map((p) => `/${p.slug}`);

  for (const p of PAGES) {
    const html = pages.get(p.file);
    if (!html) continue;
    const where = `site/${p.file}`;

    // R2 — head, single h1, entity status, doc version, nav parity.
    if (!/<html lang="id">/.test(html)) add('R2', `${where}: atribut lang="id" tidak ada`);
    const h1 = html.match(/<h1\b/g) || [];
    if (h1.length !== 1) add('R2', `${where}: jumlah <h1> = ${h1.length}, harus 1`);
    const title = html.match(/<title>(.*?)<\/title>/);
    if (!title || !title[1].trim().endsWith('· Faiz Public Service'))
      add('R2', `${where}: <title> harus berakhir "· Faiz Public Service"`);
    const desc = html.match(/<meta name="description" content="([^"]*)"/);
    if (!desc) add('R2', `${where}: meta description tidak ada`);
    else if (desc[1].length < 50 || desc[1].length > 160)
      add('R2', `${where}: meta description ${desc[1].length} karakter, harus 50-160`);
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/);
    const wantCanonical = `${SITE_ORIGIN}/${p.slug}`;
    if (!canonical) add('R2', `${where}: canonical tidak ada`);
    else if (canonical[1] !== wantCanonical)
      add('R2', `${where}: canonical "${canonical[1]}" harus "${wantCanonical}"`);
    const status = html.match(/data-role="entity-status"/g) || [];
    if (status.length !== 1) add('R2', `${where}: status entitas = ${status.length}, harus 1`);
    if (!html.includes(`data-role="doc-version">${DOC_VERSION}<`))
      add('R2', `${where}: versi dokumen bukan ${DOC_VERSION}`);
    if (!html.includes(`data-role="doc-effective" datetime="${DOC_EFFECTIVE}"`))
      add('R2', `${where}: tanggal berlaku bukan ${DOC_EFFECTIVE}`);
    const navBlock = html.match(/<nav class="page-nav"[\s\S]*?<\/nav>/);
    if (!navBlock) add('R2', `${where}: nav.page-nav tidak ada`);
    else {
      const hrefs = [...navBlock[0].matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
      if (hrefs.join(',') !== expectedNav.join(','))
        add('R2', `${where}: isi nav "${hrefs.join(',')}" harus "${expectedNav.join(',')}"`);
    }

    // R4 — no entity claims.
    for (const [re, why] of BANNED) {
      for (const m of html.matchAll(re)) {
        const before = html.slice(Math.max(0, m.index - 80), m.index);
        if (NEGATED.test(before)) continue;
        add('R4', `${where}: ${why} ("${m[0]}")`);
      }
    }

    // R5 — typographic charset.
    for (const [re, why] of BANNED_CHARS) {
      for (const m of html.matchAll(re)) add('R5', `${where}: ${why} (U+${m[0].codePointAt(0).toString(16).toUpperCase()})`);
    }

    // R6 — anchors resolve, and never carry .html. Asset hrefs are checked as assets.
    for (const m of html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>/g)) {
      const href = m[1];
      if (/^(https?:|mailto:|#|tel:)/.test(href)) continue;
      if (href.endsWith('.html')) add('R6', `${where}: tautan memakai ekstensi .html ("${href}")`);
      const target = path.join(siteDir, resolveInternal(href));
      if (!fs.existsSync(target)) add('R6', `${where}: tautan mati "${href}" -> ${path.basename(target)}`);
    }
    // R6b — local assets resolve. Accepts both `styles.css` and `/styles.css`: the site is
    // authored with relative paths so a page opened from disk (file://) still styles, and a
    // root-absolute path here would resolve to file:///styles.css and silently load nothing.
    // Matching only `/(...)` here was a real gap — the check went blind the moment a page
    // switched to a relative path.
    for (const m of html.matchAll(/<(?:link|script)\b[^>]*?(?:href|src)="([^"#][^"]*)"/g)) {
      const ref = m[1];
      if (/^(https?:|data:|\/\/)/.test(ref)) continue;
      const asset = path.join(siteDir, ref.replace(/^\//, ''));
      if (!fs.existsSync(asset)) add('R6', `${where}: aset lokal hilang "${ref}"`);
    }

    // R4b — required facts are present on the pages that must state them.
    for (const [fact, files] of REQUIRED_FACTS) {
      if (!files.includes(p.file)) continue;
      if (!html.toLowerCase().includes(fact.toLowerCase()))
        add('R4', `${where}: fakta wajib hilang ("${fact}")`);
    }

    // R10 — no placeholder copy ships.
    const placeholder = html.match(PLACEHOLDER);
    if (placeholder) add('R10', `${where}: teks placeholder ("${placeholder[0]}")`);

    // R9 — zero third-party requests.
    for (const [re, why] of THIRD_PARTY) {
      for (const m of html.matchAll(new RegExp(re.source, 'gi'))) add('R9', `${where}: ${why} ("${m[0]}")`);
    }
  }

  // R3 — the word Yayasan lives only inside the disclaimer on statement.html.
  const statement = pages.get('statement.html');
  if (statement) {
    const disclaimers = statement.match(/<p\b[^>]*data-role="legal-entity-disclaimer"[^>]*>[\s\S]*?<\/p>/g) || [];
    if (disclaimers.length < 1)
      add('R3', 'site/statement.html: paragraf data-role="legal-entity-disclaimer" tidak ada');
  }
  for (const [file, html] of pages) {
    const stripped = stripDisclaimers(html);
    if (/yayasan/i.test(stripped)) {
      add('R3', `site/${file}: kata "Yayasan" di luar paragraf disclaimer`);
    }
  }

  // R7 — clause register matches the pages, both directions.
  const register = read(path.join(docsDir, 'legal-register.md'));
  if (!register) add('R7', 'docs/legal-register.md tidak ada');
  else {
    const listed = new Map();
    for (const m of register.matchAll(/^\|\s*([A-Z]{3}-\d{2})\s*\|\s*([a-z-]+)\s*\|/gm)) {
      listed.set(m[1], m[2]);
    }
    const present = new Map();
    for (const [file, html] of pages) {
      const slug = file.replace(/\.html$/, '');
      for (const m of html.matchAll(/data-clause="([A-Z]{3}-\d{2})"/g)) {
        present.set(m[1], slug === 'index' ? '' : slug);
      }
    }
    for (const [id, slug] of listed) {
      if (!present.has(id)) add('R7', `register mencantumkan ${id} tetapi tidak ada di halaman`);
      else if (present.get(id) !== slug) add('R7', `register menaruh ${id} di "${slug}", halaman menaruhnya di "${present.get(id)}"`);
    }
    for (const [id] of present) {
      if (!listed.has(id)) add('R7', `halaman memuat klausul ${id} tetapi register tidak mencantumkannya`);
    }
  }

  // R8 — tokens, print sheet, and measured contrast.
  const css = read(path.join(siteDir, 'styles.css'));
  if (!css) add('R8', 'site/styles.css tidak ada');
  else {
    if (!/color-scheme:\s*light/.test(css)) add('R8', 'styles.css: color-scheme: light tidak ada');
    if (!/@media print/.test(css)) add('R8', 'styles.css: @media print tidak ada');
    for (const [token, value] of Object.entries(TOKENS)) {
      const hits = css.match(new RegExp(`${token}:\\s*${value};`, 'g')) || [];
      if (hits.length !== 1) add('R8', `styles.css: ${token}: ${value}; muncul ${hits.length} kali, harus 1`);
    }
    for (const [fg, bg, min] of CONTRAST_PAIRS) {
      const ratio = contrast(TOKENS[fg], TOKENS[bg]);
      if (ratio < min) add('R8', `kontras ${fg} di ${bg} = ${ratio.toFixed(2)}:1, minimal ${min}:1`);
    }
  }

  return { findings };
}
