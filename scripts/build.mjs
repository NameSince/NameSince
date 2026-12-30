// NameSince build: load model -> checks -> render pages -> JSON -> sitemaps -> file-count check.
// Usage: node scripts/build.mjs [--allow-missing-states] [--out dist] [--site https://namesince.com]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadModel, NAME_PAGE_TARGET, trimPageSlugs } from './lib/data.mjs';
import { runChecks, checkFileCount, FILE_LIMIT } from './lib/checks.mjs';
import { loadLifeTables, addAlive } from './lib/alive.mjs';
import { writeJson, shardKey } from './lib/json.mjs';
import { writeSitemaps } from './lib/sitemap.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
// Cache busting: every /assets/*.css|js link gets ?v=<build time>, so a deploy never mixes new HTML with an old cached stylesheet.
const ASSET_V = Date.now().toString(36);
const bustAssets = (html) => html.replace(/(["'])(\/assets\/[\w./-]+\.(?:css|js))\1/g, (m, q, u) => `${q}${u}?v=${ASSET_V}${q}`);
const root = path.resolve(here, '..');
const t0 = Date.now();
const argv = process.argv.slice(2);
const flag = n => argv.includes(n);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const allowMissingStates = flag('--allow-missing-states');
const outDir = path.resolve(root, opt('--out', 'dist'));
const siteUrl = (opt('--site', process.env.SITE_URL || 'https://namesince.com')).replace(/\/$/, '');
const fail = msg => { console.error(`\nBUILD FAILED: ${msg}`); process.exit(1); };
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

function copyDir(src, dst) {
  let n = 0;
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) n += copyDir(s, d); else { fs.copyFileSync(s, d); n++; }
  }
  return n;
}
function countFiles(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) n += e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1;
  return n;
}

async function main() {
  process.chdir(root);
  // 1. model
  const model = await loadModel({ rawDir: 'data/raw', allowMissingStates, namePageTarget: NAME_PAGE_TARGET, log });
  log(`model: ${model.firstYear}-${model.latestYear}, ${model.names.size} names, ${model.pageSlugs.size} page slugs, states: ${model.states ? model.states.size : 'none'}`);

  // 1b. §13 alive-today estimates (off when the life table file is absent)
  const lt = loadLifeTables();
  if (lt) { addAlive(model, lt); log(`alive estimates: on (life tables, reference year ${model.aliveRef})`); } else log('alive estimates: off (no life table file)');

  // 2. checks
  const errors = runChecks(model);
  if (errors.length) { errors.forEach(e => console.error(' - ' + e)); fail(`${errors.length} data check(s) failed`); }
  log('data checks passed');

  // 3. file budget: cap name pages so everything else fits (margin for small extras)
  const assetsDir = path.join(root, 'src/assets');
  const assetCount = fs.existsSync(assetsDir) ? countFiles(assetsDir) : 0;
  const shardCount = new Set([...model.names.keys()].map(shardKey).filter(Boolean)).size;
  const fixedEstimate = model.Y /* years */ + 51 /* states */ + 100 /* turning */ + 40 /* lists, home, 404, about... */
    + shardCount + 2 /* birthday, quiz */ + assetCount + 8 /* sitemaps, robots, _headers, meta, key */;
  const nameCap = Math.min(NAME_PAGE_TARGET, FILE_LIMIT - 200 - fixedEstimate);
  const dropped = trimPageSlugs(model, nameCap);
  if (dropped) log(`file budget: trimmed ${dropped} name pages (cap ${nameCap})`);

  // 4. output dir
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const nAssets = copyDir(assetsDir, path.join(outDir, 'assets'));
  log(`copied ${nAssets} assets`);

  // 5. pages
  const perType = {};
  const sitemapUrls = [];
  const htmlPath = path.join(here, 'lib/html.mjs');
  const pagesDir = path.join(here, 'lib/pages');
  if (!fs.existsSync(htmlPath)) console.warn('WARNING: scripts/lib/html.mjs missing; skipping page rendering');
  else if (!fs.existsSync(pagesDir)) console.warn('WARNING: scripts/lib/pages/ missing; no pages rendered');
  else {
    const h = await import(pathToFileURL(htmlPath).href);
    if (typeof h.setSiteInfo === "function") h.setSiteInfo({ latestYear: model.latestYear, dataDate: model.dataDate });
    const seen = new Set();
    for (const file of fs.readdirSync(pagesDir).filter(f => f.endsWith('.mjs')).sort()) {
      const type = file.replace(/\.mjs$/, '');
      const mod = await import(pathToFileURL(path.join(pagesDir, file)).href);
      if (typeof mod.render !== 'function') { console.warn(`WARNING: pages/${file} has no render(); skipped`); continue; }
      const t1 = Date.now();
      let pages;
      try { pages = await mod.render(model, h); } catch (e) { console.error(e); fail(`pages/${file} render() threw: ${e.message}`); }
      if (!Array.isArray(pages)) fail(`pages/${file} render() did not return an array`);
      for (const p of pages) {
        if (!p || typeof p.path !== 'string' || typeof p.html !== 'string') fail(`pages/${file} returned a page without path/html`);
        const rel = p.path.replace(/^\/+/, '');
        if (rel.includes('..')) fail(`pages/${file}: bad path ${p.path}`);
        if (seen.has(rel)) fail(`pages/${file}: duplicate path ${rel}`);
        seen.add(rel);
        const dst = path.join(outDir, rel);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.writeFileSync(dst, bustAssets(p.html));
        if (p.sitemap !== false && p.url) sitemapUrls.push({ loc: p.url, lastmod: p.lastmod || model.dataDate });
      }
      perType[type] = pages.length;
      log(`pages/${type}: ${pages.length} files (${Date.now() - t1} ms)`);
    }
    // PWA offline fallback page (noindex, not in the sitemap)
    if (typeof h.offlinePage === 'function') {
      fs.mkdirSync(path.join(outDir, 'offline'), { recursive: true });
      fs.writeFileSync(path.join(outDir, 'offline/index.html'), h.offlinePage());
    }
  }

  // 5a. favicon.ico at the site root (browsers ask for /favicon.ico)
  const ico = path.join(root, 'src/favicon.ico');
  if (fs.existsSync(ico)) fs.copyFileSync(ico, path.join(outDir, 'favicon.ico'));

  // 5b. service worker at the site root (scope /), cache name versioned by package version + build time
  const swSrc = path.join(root, 'src/sw.js');
  if (fs.existsSync(swSrc)) {
    const pkgVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version || '0';
    const swVersion = `${pkgVersion}-${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)}`;
    fs.writeFileSync(path.join(outDir, 'sw.js'), fs.readFileSync(swSrc, 'utf8').replace('__NS_VERSION__', swVersion));
    log(`service worker ${swVersion}`);
  }

  // 6. JSON
  const js = writeJson(model, outDir);
  const largest = js.written.filter(w => w.rel.startsWith('data/search/')).sort((a, b) => b.bytes - a.bytes)[0];
  log(`json: ${js.shards} search shards (largest ${largest?.rel} ${(largest?.bytes / 1024).toFixed(0)} KB), birthday.json, quiz.json`);

  // 7. sitemaps, robots, indexnow key, headers
  sitemapUrls.sort((a, b) => (a.loc < b.loc ? -1 : 1));
  writeSitemaps(sitemapUrls, outDir, siteUrl);
  const key = process.env.INDEXNOW_KEY;
  if (key) {
    if (!/^[A-Za-z0-9-]{8,128}$/.test(key)) fail('INDEXNOW_KEY must be 8-128 letters, digits or dashes');
    fs.writeFileSync(path.join(outDir, `${key}.txt`), key);
  }
  fs.writeFileSync(path.join(outDir, '_headers'), [
    '/assets/*', '  Cache-Control: public, max-age=604800', '',
    '/data/*', '  Cache-Control: public, max-age=86400', '',
    '/sw.js', '  Cache-Control: no-cache', '',
    '/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin', '',
    '/', '  Cache-Control: public, max-age=3600', '',
    '/*/', '  Cache-Control: public, max-age=3600', '',
    '/*.html', '  Cache-Control: public, max-age=3600', '',
  ].join('\n'));

  // 8. meta + file count (build-meta.json counted too)
  const files = countFiles(outDir) + 1;
  fs.writeFileSync(path.join(outDir, 'build-meta.json'), JSON.stringify({
    latestYear: model.latestYear, dataDate: model.dataDate, buildDate: model.buildDate, files,
    urls: sitemapUrls.map(u => siteUrl + u.loc),
  }));
  const fileErrors = checkFileCount(countFiles(outDir));
  if (fileErrors.length) { fileErrors.forEach(e => console.error(' - ' + e)); fail('file count check failed'); }

  console.log('\nSummary');
  for (const [t, n] of Object.entries(perType)) console.log(`  ${t.padEnd(12)} ${n}`);
  console.log(`  search shards ${js.shards}`);
  console.log(`  name pages allowed ${model.pageSlugs.size}`);
  console.log(`  sitemap urls ${sitemapUrls.length}`);
  console.log(`  total files  ${countFiles(outDir)} (limit < ${FILE_LIMIT})`);
  console.log(`  data through ${model.latestYear} (data date ${model.dataDate}), built ${model.buildDate} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main().catch(e => { console.error(e); fail(e.message); });
