// Fails when the built site grows past budget.json. Run after `npm run build`.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const budget = JSON.parse(readFileSync(new URL('../budget.json', import.meta.url), 'utf8'));
if (!existsSync(dist)) { console.error('dist/ not found — run `npm run build` first.'); process.exit(2); }

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk(dist).map((p) => ({ rel: relative(dist, p).replaceAll('\\', '/'), size: statSync(p).size, path: p }));
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const globRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$');
let failed = 0;
const row = (name, val, limit) => {
  const ok = val <= limit;
  if (!ok) failed++;
  console.log(`${ok ? '✔' : '✘'} ${name.padEnd(34)} ${kb(val).padStart(10)} / ${kb(limit).padStart(10)}  (${Math.round((val / limit) * 100)}%)`);
};

for (const [rel, limit] of Object.entries(budget.gzip ?? {})) {
  const f = files.find((x) => x.rel === rel);
  if (!f) { console.log(`✘ ${rel} is missing from dist`); failed++; continue; }
  row(`${rel} (gzip)`, gzipSync(readFileSync(f.path), { level: 9 }).length, limit);
}
for (const [glob, limit] of Object.entries(budget.maxFileBytes ?? {})) {
  const re = globRe(glob);
  const hit = files.filter((f) => re.test(f.rel));
  if (!hit.length) { console.log(`✘ no files match ${glob}`); failed++; continue; }
  const biggest = hit.reduce((a, b) => (b.size > a.size ? b : a));
  row(`largest ${glob} (${hit.length})`, biggest.size, limit);
}
const total = files.filter((f) => !f.rel.endsWith('.map')).reduce((n, f) => n + f.size, 0);
row('total site (no source maps)', total, budget.totalBytesExcludingMaps);
console.log(failed ? `\n${failed} budget check(s) failed.` : '\nWithin budget.');
process.exit(failed ? 1 : 0);
