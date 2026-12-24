// Tell IndexNow (Bing, Yandex, ...) which URLs changed. Runs after deploy, only when new SSA data was pushed.
// Needs INDEXNOW_KEY (GitHub secret). build.mjs writes dist/<key>.txt so engines can verify the key.
// Reads dist/build-meta.json { urls: [...] } (absolute URLs or site paths like /name/olivia/).
// Never fails the job: the site is already deployed.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SITE = new URL('https://namesince.com');
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const CHUNK = 10000;

async function main() {
  const key = (process.env.INDEXNOW_KEY || '').trim();
  if (!key) { console.log('IndexNow: no INDEXNOW_KEY set, skipping.'); return; }

  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  let meta;
  try {
    meta = JSON.parse(await readFile(path.join(root, 'dist', 'build-meta.json'), 'utf8'));
  } catch (e) {
    console.log(`IndexNow: cannot read dist/build-meta.json (${e.message}), skipping.`);
    return;
  }
  if (meta.fixture || meta.test) { console.log('IndexNow: test build, skipping.'); return; }

  const seen = new Set();
  for (const u of Array.isArray(meta.urls) ? meta.urls : []) {
    try {
      const url = new URL(String(u), SITE);
      if (url.host === SITE.host) seen.add(url.href);
    } catch { /* ignore bad entries */ }
  }
  const urls = [...seen];
  if (!urls.length) { console.log('IndexNow: no URLs to submit.'); return; }

  for (let i = 0; i < urls.length; i += CHUNK) {
    const urlList = urls.slice(i, i + CHUNK);
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host: SITE.host, key, keyLocation: `${SITE.origin}/${key}.txt`, urlList }),
        signal: AbortSignal.timeout(30000),
      });
      console.log(`IndexNow: submitted ${urlList.length} URLs -> HTTP ${res.status}`);
    } catch (e) {
      console.log(`IndexNow: request failed (${e.message}).`);
    }
  }
}

main().catch((e) => console.log(`IndexNow: error (${e.message}).`)).finally(() => process.exit(0));
