// scripts/audit.mjs — the release gate. Exit 1 on any finding.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit } from './rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { findings } = audit({
  siteDir: path.join(ROOT, 'site'),
  docsDir: path.join(ROOT, 'docs'),
});

const byRule = new Map();
for (const f of findings) byRule.set(f.rule, [...(byRule.get(f.rule) || []), f]);

for (const [rule, list] of [...byRule].sort()) {
  console.log(`\n${rule} (${list.length})`);
  for (const f of list) console.log(`  - ${f.message}`);
}

console.log(`\n${findings.length === 0 ? 'PASS' : 'FAIL'}: ${findings.length} temuan`);
process.exit(findings.length === 0 ? 0 : 1);
