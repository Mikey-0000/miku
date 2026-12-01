// MIKU OS build script — bundles src/main.tsx with esbuild and emits ./dist.
// Usage: node scripts/build.mjs            (production build)
//        node scripts/build.mjs --serve    (dev server with live rebuild)
import * as esbuild from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const serve = process.argv.includes('--serve');

const options = {
  entryPoints: [resolve(root, 'src/main.tsx')],
  bundle: true,
  outdir: resolve(dist, 'assets'),
  entryNames: 'miku-os',
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: !serve,
  sourcemap: serve ? 'inline' : true,
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': serve ? '"development"' : '"production"' },
  alias: { '@': resolve(root, 'src') },
  loader: { '.svg': 'dataurl', '.woff2': 'file' },
  logLevel: 'info',
};

async function prepare() {
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  let html = await readFile(resolve(root, 'index.html'), 'utf8');
  html = html.replace('%BUILD_TIME%', new Date().toISOString());
  await writeFile(resolve(dist, 'index.html'), html);
  if (existsSync(resolve(root, 'public'))) {
    await cp(resolve(root, 'public'), dist, { recursive: true });
  }
  // Stamp the service worker with this build so each deploy gets a fresh cache (and old ones are removed).
  const swPath = resolve(dist, 'sw.js');
  if (existsSync(swPath)) {
    const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
    await writeFile(swPath, (await readFile(swPath, 'utf8')).replace('%BUILD_VERSION%', stamp));
  }
  // SPA-less static host helper: GitHub Pages ignores underscores unless told otherwise.
  await writeFile(resolve(dist, '.nojekyll'), '');
}

await prepare();

if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: dist, port: 5173 });
  console.log(`MIKU OS dev server → http://localhost:${port}`);
} else {
  await esbuild.build(options);
  console.log('MIKU OS build complete → dist/');
}
