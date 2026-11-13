// scripts/scaffold.mjs — writes the seven page stubs from one chrome template.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES, SITE_ORIGIN, DOC_VERSION, DOC_EFFECTIVE } from './rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');

const navHtml = (current) =>
  [
    '<nav class="page-nav" aria-label="Dokumen">',
    ...PAGES.map(
      (p) => `  <a href="/${p.slug}"${p.slug === current ? ' aria-current="page"' : ''}>${p.nav}</a>`
    ),
    '</nav>',
  ].join('\n');

const page = ({ slug, title, description, body }) => `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Faiz Public Service</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${SITE_ORIGIN}/${slug}">
<meta property="og:title" content="${title} · Faiz Public Service">
<meta property="og:description" content="${description}">
<meta property="og:type" content="article">
<meta property="og:url" content="${SITE_ORIGIN}/${slug}">
<meta name="robots" content="index, follow">
<link rel="stylesheet" href="/styles.css">
<link rel="icon" href="/favicon.svg">
</head>
<body>
<div class="status-strip" data-role="entity-status" role="note">
  <div class="status-strip__inner">
    <span>Perorangan, bukan badan hukum</span>
    <span>Tanpa biaya, tidak menerima uang</span>
    <span>Balasan 7 hari kerja</span>
  </div>
</div>

<header class="masthead">
  <p class="wordmark"><span class="name">Faiz Public Service</span><span class="sub">Layanan Publik Faiz · Depok</span></p>
${navHtml(slug)}
</header>

<main>
${body}
</main>

<footer class="colophon">
  <span>Faiz Public Service · praktik layanan perorangan Muhammad Faiz Assariy, Depok</span>
  <span>Versi dokumen <span data-role="doc-version">${DOC_VERSION}</span> · berlaku sejak <time data-role="doc-effective" datetime="${DOC_EFFECTIVE}">13 November 2026</time></span>
  <span>Surel: <a href="mailto:faiz.assariy@gmail.com">faiz.assariy@gmail.com</a></span>
</footer>
</body>
</html>
`;

const META = {
  'index.html': 'Faiz Public Service: bantuan teknis perorangan untuk rangkaian, papan sirkuit, dan firmware. Tanpa biaya, dengan ketentuan tertulis.',
  'piagam.html': 'Enam pasal yang menjadi dasar Faiz Public Service: ikhlas, jujur soal batas, tidak menyalahgunakan kepercayaan, berani menolak.',
  'layanan.html': 'Empat bentuk bantuan Faiz Public Service: klinik rangkaian, review desain, pendampingan belajar, dan rujukan ke pihak yang lebih tepat.',
  'statement.html': 'Pernyataan resmi Faiz Public Service: praktik layanan perorangan oleh Muhammad Faiz Assariy, bukan badan hukum, tanpa biaya.',
  'tos.html': 'Ketentuan Layanan Faiz Public Service: ruang lingkup, batas tanggung jawab, kekayaan intelektual, dan hukum yang berlaku.',
  'toa.html': 'Ketentuan Bantuan Faiz Public Service: apa yang kamu terima, apa yang tidak, kewajibanmu, dan cara menyatakan penerimaan.',
  'privasi.html': 'Pemberitahuan privasi Faiz Public Service: data yang diproses, dasar pemrosesan, masa simpan, dan hakmu menurut UU 27/2022.',
};

export function scaffold() {
  fs.mkdirSync(SITE, { recursive: true });
  for (const p of PAGES) {
    const out = path.join(SITE, p.file);
    if (fs.existsSync(out)) {
      console.log(`[skip] ${p.file}`);
      continue;
    }
    fs.writeFileSync(
      out,
      page({
        slug: p.slug,
        title: p.nav,
        description: META[p.file],
        body: `  <h1>${p.nav}</h1>\n  <p class="lede">Isi halaman ini menyusul.</p>`,
      })
    );
    console.log(`[new] ${p.file}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) scaffold();
