// Browser data files: /data/search/xx.json, /data/birthday.json, /data/quiz.json (see CONTRACT.md).
import fs from 'node:fs';
import path from 'node:path';

function series(arr, firstYear) {
  if (!arr) return [0, []];
  let a = 0, b = arr.length - 1;
  while (a <= b && !arr[a]) a++;
  while (b >= a && !arr[b]) b--;
  if (a > b) return [0, []];
  return [firstYear + a, Array.from(arr.subarray(a, b + 1))];
}

export const SPLIT_BYTES = 150000, SPLIT_TOP = 40;
export function shardKey(slug) { return /^[a-z]{2}/.test(slug) ? slug.slice(0, 2) : null; }

export function writeJson(model, outDir) {
  const { names, pageSlugs, firstYear, latestYear, Y } = model;
  const dataDir = path.join(outDir, 'data'), searchDir = path.join(dataDir, 'search');
  fs.mkdirSync(searchDir, { recursive: true });
  const written = [];
  const put = (rel, obj) => { const f = path.join(dataDir, rel); fs.writeFileSync(f, JSON.stringify(obj)); written.push({ rel: 'data/' + rel, bytes: fs.statSync(f).size }); };

  // search shards
  const shards = new Map();
  for (const rec of names.values()) {
    const k = shardKey(rec.slug); if (!k) continue;
    if (!shards.has(k)) shards.set(k, []);
    shards.get(k).push(rec);
  }
  // Big two-letter shards are split: xx.json becomes ["*"] + the top SPLIT_TOP rows (for suggestions while only
  // two letters are typed) + every two-letter name; the full rows live in xxx.json by first three letters.
  // Readers: if rows[0] is "*" and the query has 3+ letters, load the three-letter shard (see src/assets/*.js).
  const row = r => [r.name, pageSlugs.has(r.slug) ? 1 : 0, ...series(r.F, firstYear), ...series(r.M, firstYear)];
  let split = 0;
  for (const [k, recs] of [...shards].sort()) {
    recs.sort((a, b) => b.total - a.total || (a.slug < b.slug ? -1 : 1));
    const rows = recs.map(row);
    if (JSON.stringify(rows).length <= SPLIT_BYTES) { put(`search/${k}.json`, rows); continue; }
    split++;
    const head = ['*'], by3 = new Map();
    recs.forEach((r, i) => {
      if (i < SPLIT_TOP || r.slug.length === 2) head.push(rows[i]);
      if (r.slug.length >= 3) { const k3 = r.slug.slice(0, 3); if (!by3.has(k3)) by3.set(k3, []); by3.get(k3).push(rows[i]); }
    });
    put(`search/${k}.json`, head);
    for (const [k3, rs] of by3) put(`search/${k3}.json`, rs);
  }

  // birthday: top 12 combined per year
  const all = [...names.values()];
  const top = {};
  for (let yi = 0; yi < Y; yi++) {
    const best = [];
    for (const r of all) {
      const c = (r.F ? r.F[yi] : 0) + (r.M ? r.M[yi] : 0);
      if (!c || (best.length === 12 && c <= best[11][1])) continue;
      best.push([r.name, c]); best.sort((a, b) => b[1] - a[1]); if (best.length > 12) best.pop();
    }
    top[firstYear + yi] = best;
  }
  put('birthday.json', { firstYear, latestYear, top });

  // quiz: sharp decade peaks, round-robin across decades for variety
  const byDecade = new Map();
  for (const r of all) {
    if (r.total < 20000) continue;
    const dec = new Map();
    for (let yi = 0; yi < Y; yi++) {
      const c = (r.F ? r.F[yi] : 0) + (r.M ? r.M[yi] : 0);
      if (c) { const d = Math.floor((firstYear + yi) / 10) * 10; dec.set(d, (dec.get(d) || 0) + c); }
    }
    let bd = 0, bc = 0;
    for (const [d, c] of dec) if (c > bc) { bc = c; bd = d; }
    if (bc / r.total < 0.35) continue;
    if (!byDecade.has(bd)) byDecade.set(bd, []);
    byDecade.get(bd).push([r.name, bd, r.total]);
  }
  const lists = [...byDecade.keys()].sort().map(d => byDecade.get(d).sort((a, b) => b[2] - a[2]));
  const quiz = [];
  for (let i = 0; quiz.length < 600 && lists.some(l => i < l.length); i++) for (const l of lists) if (i < l.length && quiz.length < 600) quiz.push(l[i]);
  put('quiz.json', quiz);

  return { files: written.length, shards: shards.size, written };
}
