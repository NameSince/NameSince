// Loads SSA raw zips into the Model described in CONTRACT.md.
import fs from 'node:fs';
import path from 'node:path';
import { readZip } from './zip.mjs';

export const NAME_PAGE_TARGET = 17000;
export const STATE_FIRST_YEAR = 1910;
const GOOD_NAME = /^[A-Za-z]{2,}$/;

export const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};
const slugify = s => s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

export function loadFilter(file = 'data/filter.txt') {
  if (!fs.existsSync(file)) return new Set();
  return new Set(fs.readFileSync(file, 'utf8').split(/\r?\n/).map(s => s.trim().toLowerCase()).filter(s => s && !s.startsWith('#')));
}

function latestRawDir(rawDir) {
  if (!fs.existsSync(rawDir)) throw new Error(`data: ${rawDir} does not exist`);
  const ys = fs.readdirSync(rawDir).filter(d => /^\d{4}$/.test(d) && fs.statSync(path.join(rawDir, d)).isDirectory()).sort();
  if (!ys.length) throw new Error(`data: no YYYY folder under ${rawDir}`);
  return path.join(rawDir, ys.at(-1));
}

function noteIssue(issues, key, v) { if (issues[key].length < 20) issues[key].push(v); }

function competitionRanks(list, yi, sex, names, pageSlugs) {
  let rank = 0, prev = -1;
  for (let i = 0; i < list.length; i++) {
    const rec = names.get(list[i]);
    const c = rec[sex][yi];
    if (c !== prev) { rank = i + 1; prev = c; }
    if (pageSlugs.has(rec.slug)) rec.rank[sex][yi] = Math.min(rank, 32767);
  }
}

export async function loadModel({ rawDir = 'data/raw', allowMissingStates = false, namePageTarget = NAME_PAGE_TARGET, filterFile = 'data/filter.txt', log = () => {} } = {}) {
  const t0 = Date.now();
  const dir = latestRawDir(rawDir);
  const natZip = path.join(dir, 'names.zip');
  if (!fs.existsSync(natZip)) throw new Error(`data: missing ${natZip}`);
  const filter = loadFilter(filterFile);
  const issues = { badNames: [], testRows: [], filteredCount: 0, filterFile, filter: [...filter] };

  const entries = readZip(natZip);
  for (const e of entries) if (/test/i.test(e.name)) noteIssue(issues, 'testRows', `zip entry ${e.name}`);
  const yob = entries.map(e => ({ e, m: /^yob(\d{4})\.txt$/i.exec(e.base) })).filter(x => x.m)
    .map(x => ({ e: x.e, year: +x.m[1] })).sort((a, b) => a.year - b.year);
  if (!yob.length) throw new Error('data: no yobYYYY.txt files in names.zip');
  const firstYear = yob[0].year, latestYear = yob.at(-1).year, Y = latestYear - firstYear + 1;
  if (yob.length !== Y) throw new Error(`data: yob years not contiguous (${yob.length} files for ${firstYear}-${latestYear})`);
  const years = Array.from({ length: Y }, (_, i) => firstYear + i);
  const totals = { F: new Int32Array(Y), M: new Int32Array(Y) };
  const names = new Map();
  const ranked = { F: [], M: [] };
  let rowsLatest = 0;

  for (const { e, year } of yob) {
    const yi = year - firstYear;
    const lines = e.getText().split(/\r?\n/);
    const yearList = { F: [], M: [] };
    let rows = 0;
    for (const line of lines) {
      if (!line) continue;
      rows++;
      const parts = line.split(',');
      if (line.includes('TEST') && parts.some(f => f.trim() === 'TEST')) noteIssue(issues, 'testRows', `${e.name}: ${line}`);
      if (parts.length !== 3) { noteIssue(issues, 'badNames', `${e.name}: malformed line "${line}"`); continue; }
      const [name, sex, cs] = parts;
      const count = +cs;
      if (filter.has(name.toLowerCase())) { issues.filteredCount++; continue; }
      if (!GOOD_NAME.test(name)) { noteIssue(issues, 'badNames', `${e.name}: ${name}`); continue; }
      if ((sex !== 'F' && sex !== 'M') || !Number.isInteger(count) || count <= 0) { noteIssue(issues, 'badNames', `${e.name}: bad row "${line}"`); continue; }
      const slug = name.toLowerCase();
      let rec = names.get(slug);
      if (!rec) {
        rec = { slug, name, F: null, M: null, total: 0, totalF: 0, totalM: 0, peakYear: 0, peakCount: 0, first: year, rank: { F: null, M: null }, states: null };
        names.set(slug, rec);
      }
      if (!rec[sex]) rec[sex] = new Int32Array(Y);
      rec[sex][yi] += count;
      totals[sex][yi] += count;
      yearList[sex].push(slug);
    }
    if (year === latestYear) rowsLatest = rows;
    for (const sex of ['F', 'M']) {
      const arr = [...new Set(yearList[sex])];
      arr.sort((a, b) => names.get(b)[sex][yi] - names.get(a)[sex][yi] || (a < b ? -1 : 1));
      ranked[sex][yi] = arr;
    }
  }
  const dataDate = yob.at(-1).e.mtime;

  for (const rec of names.values()) {
    let tf = 0, tm = 0, py = 0, pc = -1;
    for (let i = 0; i < Y; i++) {
      const f = rec.F ? rec.F[i] : 0, m = rec.M ? rec.M[i] : 0;
      tf += f; tm += m;
      if (f + m > pc) { pc = f + m; py = i; }
    }
    rec.totalF = tf; rec.totalM = tm; rec.total = tf + tm;
    rec.peakYear = firstYear + py; rec.peakCount = pc;
  }
  log(`national parsed: ${names.size} names in ${Date.now() - t0} ms`);

  const pageSlugs = choosePageSlugs(names, ranked, Y - 1, namePageTarget);
  for (const slug of pageSlugs) {
    const rec = names.get(slug);
    rec.rank = { F: rec.F ? new Int16Array(Y) : null, M: rec.M ? new Int16Array(Y) : null };
  }
  for (const sex of ['F', 'M']) for (let yi = 0; yi < Y; yi++) competitionRanks(ranked[sex][yi], yi, sex, names, pageSlugs);

  const now = new Date();
  const model = {
    years, firstYear, latestYear, Y, dataDate,
    buildDate: now.toISOString().slice(0, 10), buildYear: now.getUTCFullYear(),
    totals, rowsLatest, names, ranked, pageSlugs, states: null,
    stateYears: Array.from({ length: Math.max(0, latestYear - STATE_FIRST_YEAR + 1) }, (_, i) => STATE_FIRST_YEAR + i),
    issues, rawDir: dir,
  };

  const stZip = path.join(dir, 'namesbystate.zip');
  if (fs.existsSync(stZip)) {
    loadStates(model, stZip, filter);
    log(`states parsed in ${Date.now() - t0} ms total`);
  } else if (!allowMissingStates) {
    throw new Error(`data: missing ${stZip} (use --allow-missing-states to build without state pages)`);
  } else log(`states: ${stZip} missing, building without states`);
  model.territories = null;
  const trZip = path.join(dir, 'namesbyterritory.zip');
  if (fs.existsSync(trZip)) { loadTerritories(model, trZip, filter); log(`territories parsed: ${model.territories ? [...model.territories.keys()].join(', ') : 'none'}`); }
  model.loadMs = Date.now() - t0;
  return model;
}

/** Union of latest-year top 1000 per sex, then fill with top names by total until `target` slugs. */
export function choosePageSlugs(names, ranked, latestIdx, target) {
  const set = new Set();
  for (const sex of ['F', 'M']) for (const s of ranked[sex][latestIdx].slice(0, 1000)) set.add(s);
  const byTotal = [...names.values()].sort((a, b) => b.total - a.total || (a.slug < b.slug ? -1 : 1));
  for (const rec of byTotal) { if (set.size >= target) break; set.add(rec.slug); }
  return set;
}

/** Shrink model.pageSlugs to `max` (keeps latest top 1000 each sex; drops lowest totals). */
export function trimPageSlugs(model, max) {
  if (model.pageSlugs.size <= max) return 0;
  const keep = choosePageSlugs(model.names, model.ranked, model.Y - 1, max);
  let dropped = 0;
  for (const slug of model.pageSlugs) if (!keep.has(slug)) {
    const rec = model.names.get(slug); rec.rank = { F: null, M: null }; rec.states = null; dropped++;
  }
  model.pageSlugs = keep;
  return dropped;
}

function topN(arr, n) { return arr.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n); }

// Parses one area file (state XX.TXT or territory PR.TXT/TR.TXT) into an area record.
// onRow(slug, year, count) lets the caller accumulate per-name data (states only).
function parseAreaFile(model, e, code, info, y0, filter, onRow) {
  const { names, latestYear, totals, firstYear, issues } = model;
  const AY = latestYear - y0 + 1;
  const rec = {
    code, name: info.name, slug: info.slug,
    totals: { F: new Int32Array(AY), M: new Int32Array(AY) },
    latestTop: { F: [], M: [] }, number1: { F: [], M: [] }, distinct: [], rising: [],
  };
  const best = { F: new Array(AY).fill(null), M: new Array(AY).fill(null) };
  const latestRows = { F: [], M: [] };
  const prevCounts = { F: new Map(), M: new Map() };
  for (const line of e.getText().split(/\r?\n/)) {
    if (!line) continue;
    const parts = line.split(',');
    if (line.includes('TEST') && parts.some(f => f.trim() === 'TEST')) noteIssue(issues, 'testRows', `${e.name}: ${line}`);
    if (parts.length !== 5) { noteIssue(issues, 'badNames', `${e.name}: malformed line "${line}"`); continue; }
    const [c2, sex, ys, name, cs] = parts;
    const year = +ys, count = +cs;
    if (filter.has(name.toLowerCase())) { issues.filteredCount++; continue; }
    if (!GOOD_NAME.test(name)) { noteIssue(issues, 'badNames', `${e.name}: ${name}`); continue; }
    if (c2.toUpperCase() !== code || (sex !== 'F' && sex !== 'M') || !Number.isInteger(count) || count <= 0 || year < y0 || year > latestYear) {
      noteIssue(issues, 'badNames', `${e.name}: bad row "${line}"`); continue;
    }
    const ai = year - y0, slug = name.toLowerCase();
    rec.totals[sex][ai] += count;
    const b = best[sex][ai];
    if (!b || count > b.count) best[sex][ai] = { year, slug, count };
    if (year === latestYear) latestRows[sex].push([slug, count]);
    else if (year === latestYear - 1) prevCounts[sex].set(slug, (prevCounts[sex].get(slug) || 0) + count);
    if (onRow) onRow(slug, year, count);
  }
  for (const sex of ['F', 'M']) {
    rec.latestTop[sex] = topN(latestRows[sex].slice(), 100);
    rec.number1[sex] = best[sex].filter(Boolean);
  }
  const li = latestYear - firstYear, ali = latestYear - y0;
  const cand = [];
  for (const sex of ['F', 'M']) {
    const aTot = rec.totals[sex][ali], natTot = totals[sex][li];
    if (!aTot || !natTot) continue;
    for (const [slug, count] of latestRows[sex]) {
      if (count < 25) continue;
      const n = names.get(slug);
      const nat = n && n[sex] ? n[sex][li] : 0;
      if (!nat) continue;
      const areaShare = count / aTot, nationalShare = nat / natTot;
      cand.push({ slug, count, stateShare: areaShare, nationalShare, ratio: areaShare / nationalShare, sex });
    }
  }
  rec.distinct = cand.sort((a, b) => b.ratio - a.ratio || b.count - a.count).slice(0, 30);
  // Rising in this area: latest year vs the year before (count >= 10 latest, gain > 0), top 60 by gain.
  const rise = [];
  for (const sex of ['F', 'M']) {
    for (const [slug, count] of latestRows[sex]) {
      if (count < 10) continue;
      const prev = prevCounts[sex].get(slug) || 0;
      if (count > prev) rise.push({ slug, sex, count, prev, gain: count - prev });
    }
  }
  rec.rising = rise.sort((a, b) => b.gain - a.gain || b.count - a.count).slice(0, 60);
  return rec;
}

function loadStates(model, zipPath, filter) {
  const { names, pageSlugs, latestYear, issues } = model;
  const codes = Object.keys(STATE_NAMES);
  const codeIdx = new Map(codes.map((c, i) => [c, i]));
  const NS = codes.length;
  const perName = new Map(); // slug -> { latest: Float64Array(NS), all: Float64Array(NS) }
  for (const s of pageSlugs) perName.set(s, { latest: new Float64Array(NS), all: new Float64Array(NS) });
  const states = new Map();
  for (const e of readZip(zipPath)) {
    if (/test/i.test(e.name)) noteIssue(issues, 'testRows', `zip entry ${e.name}`);
    const m = /^([A-Z]{2})\.TXT$/i.exec(e.base);
    if (!m) continue;
    const code = m[1].toUpperCase();
    if (!codeIdx.has(code)) continue; // territories are separate and not part of the 50 + DC
    const ci = codeIdx.get(code);
    const info = { name: STATE_NAMES[code], slug: slugify(STATE_NAMES[code]) };
    states.set(code, parseAreaFile(model, e, code, info, STATE_FIRST_YEAR, filter, (slug, year, count) => {
      const pn = perName.get(slug);
      if (pn) { pn.all[ci] += count; if (year === latestYear) pn.latest[ci] += count; }
    }));
  }
  for (const [slug, pn] of perName) {
    const lat = [], all = [];
    for (let i = 0; i < NS; i++) {
      if (pn.latest[i]) lat.push([codes[i], pn.latest[i]]);
      if (pn.all[i]) all.push([codes[i], pn.all[i]]);
    }
    names.get(slug).states = { latest: topN(lat, 10), allTime: topN(all, 10) };
  }
  const missing = codes.filter(c => !states.has(c));
  if (missing.length) issues.missingStates = missing;
  model.states = new Map(codes.filter(c => states.has(c)).map(c => [c, states.get(c)]));
}

export const TERRITORY_FIRST_YEAR = 1998;
export const TERRITORIES = {
  PR: { name: 'Puerto Rico', slug: 'puerto-rico' },
  TR: { name: 'Guam, USVI, American Samoa and N. Mariana Islands', slug: 'other-territories' },
};

// Territory data is published separately by SSA and is NEVER added to national totals or names.
function loadTerritories(model, zipPath, filter) {
  const { issues, latestYear } = model;
  const out = new Map();
  for (const e of readZip(zipPath)) {
    if (/test/i.test(e.name)) noteIssue(issues, 'testRows', `zip entry ${e.name}`);
    const m = /^([A-Z]{2})\.TXT$/i.exec(e.base);
    if (!m || !TERRITORIES[m[1].toUpperCase()]) continue;
    const code = m[1].toUpperCase();
    // first year: earliest year present in the file (SSA: 1998), fall back to the constant
    const text = e.getText();
    let y0 = latestYear;
    for (const mm of text.matchAll(/^[A-Z]{2},[FM],(\d{4}),/gm)) { const y = +mm[1]; if (y < y0) y0 = y; }
    y0 = Math.min(y0, TERRITORY_FIRST_YEAR);
    const rec = parseAreaFile(model, { name: e.name, getText: () => text }, code, TERRITORIES[code], y0, filter, null);
    rec.years = Array.from({ length: latestYear - y0 + 1 }, (_, i) => y0 + i);
    out.set(code, rec);
  }
  model.territories = out.size ? new Map(['PR', 'TR'].filter(c => out.has(c)).map(c => [c, out.get(c)])) : null;
}
