// Home page (§5), redesign v2: painted hero with the big search, a popularity curve, the state cartogram,
// top 10 of the latest year, fastest risers + birthday counter, "born the same year as you", explore tiles
// and quick facts. Page CSS: /assets/p-home.css (+ /assets/p-statemap.css for the cartogram).
import { stateMapSection } from '../statemap.mjs';


function risers(model, sex, li, n = 10) {
  if (li < 1) return [];
  const out = [];
  for (const slug of model.ranked[sex][li].slice(0, 1000)) {
    const arr = model.names.get(slug)[sex];
    const now = arr[li], prev = arr[li - 1];
    out.push({ slug, now, prev, gain: now - prev });
  }
  return out.sort((a, b) => b.gain - a.gain || b.now - a.now).slice(0, n).filter((r) => r.gain > 0);
}

/** 375,300,000 -> 375.3M */
function short(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  return Math.round(n).toLocaleString('en-US');
}


/* Inline, right after the curve card: open the remembered curve (#curve=<slug> wins over localStorage ns_curve)
   before first paint, so a reload or a shared link keeps the picked name. ticker.js stores new picks. */
const CURVE_RESTORE = "(function(){try{var m=/(?:^|[#&])curve=([a-z0-9-]+)/.exec(location.hash),s=m?m[1]:localStorage.getItem('ns_curve');if(!s)return;var p=document.querySelector('.hm-tries [data-slug=\\''+s+'\\']');if(!p)return;var k=p.getAttribute('data-curve');document.querySelectorAll('.hm-tries [data-curve]').forEach(function(q){q.classList.toggle('on',q===p)});document.querySelectorAll('[data-curve-panel]').forEach(function(c){c.hidden=c.getAttribute('data-curve-panel')!==k})}catch(e){}})();";
/* Inline, right after the chart of the hour: shows the countdown row before first paint (so it never shifts the card)
   and restores the remembered range (localStorage ns_mk.feat). */
const FEAT_RESTORE = "(function(){try{var f=document.querySelector('.mk-feat');if(!f)return;var t=f.querySelector('.mk-tm'),r=3600000-Date.now()%3600000,m=Math.floor(r/60000)%60,c=Math.floor(r/1000)%60;if(t&&window.fetch){t.querySelector('.mk-tmv').textContent=(m<10?'0':'')+m+':'+(c<10?'0':'')+c;t.hidden=false}var o=JSON.parse(localStorage.getItem('ns_mk')||'{}');if(/^r(10|30|a)$/.test(o.feat))f.setAttribute('data-range',o.feat)}catch(e){}})();";

/* ---------- Name market (stock-style charts), computed at build time ---------- */
const TRI = { u: '\u25B2', d: '\u25BC', z: '\u25A0', n: '\u25B2' };
const RANGES = [[10, 'r10', '10Y'], [30, 'r30', '30Y'], [0, 'ra', 'ALL']];
const r1 = (v) => Math.round(v * 10) / 10;
/** Compact series for the browser: base-36 deltas, comma separated (ticker.js decode()). */
const enc = (arr) => { let p = 0; return Array.from(arr, (v) => { const d = (v - p).toString(36); p = v; return d; }).join(','); };

/** Change from prev to now: class, short text (triangle + signed percent) and words for labels. */
function change(now, prev, prevYear, fmt) {
  if (!prev && !now) return { c: 'z', t: `${TRI.z} 0%`, w: `none recorded in ${prevYear} either` };
  if (!prev) return { c: 'n', t: `${TRI.n} New`, w: `not listed in ${prevYear}` };
  const p = ((now - prev) / prev) * 100;
  if (now === prev) return { c: 'z', t: `${TRI.z} 0.0%`, w: `unchanged from ${prevYear}` };
  const a = Math.abs(p) >= 1000 ? fmt(Math.round(Math.abs(p))) : Math.abs(p).toFixed(1);
  return now > prev
    ? { c: 'u', t: `${TRI.u} +${a}%`, w: `up ${a}% from ${prevYear}` }
    : { c: 'd', t: `${TRI.d} -${a}%`, w: `down ${a}% from ${prevYear}` };
}

/** [start, end] year indexes for a range (0 = all years since the first recorded one). */
function span(arr, n, li) {
  if (n) return [Math.max(0, li - n), li];
  let s = 0;
  while (s < li && !arr[s]) s++;
  return [s, li];
}

/** Evenly sampled points (always keeps first and last). */
function sample(arr, s, e, max) {
  const n = e - s + 1, out = [];
  if (n <= max) { for (let i = s; i <= e; i++) out.push(i); return out; }
  for (let k = 0; k < max; k++) out.push(s + Math.round((k * (n - 1)) / (max - 1)));
  return out;
}

/** Path coordinates in a W x H box, min-max scaled with padding (top pt, bottom pb). */
function coords(arr, idx, s, e, W, H, pt, pb, dec = 0) {
  let mn = Infinity, mx = -Infinity;
  for (let i = s; i <= e; i++) { if (arr[i] < mn) mn = arr[i]; if (arr[i] > mx) mx = arr[i]; }
  const f = 10 ** dec, rd = (v) => Math.round(v * f) / f;
  const X = (i) => (e === s ? W / 2 : ((i - s) / (e - s)) * W);
  const Yv = (v) => (mx === mn ? pt + (H - pt - pb) / 2 : pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb));
  const pts = idx.map((i) => [rd(X(i)), rd(Yv(arr[i]))]);
  return { pts, mn, mx, X, Yv, rd };
}

/** Small inline sparkline: one <g> per range (CSS shows the chosen one), latest point dotted. */
function spark(arr, li, label, esc, ranges = RANGES) {
  const W = 100, H = 28;
  const gs = ranges.map(([n, cls]) => {
    const [s, e] = span(arr, n, li);
    const { pts } = coords(arr, sample(arr, s, e, n === 10 ? 11 : n === 30 ? 16 : 22), s, e, W, H, 2, 2);
    const dir = arr[e] >= arr[s] ? 'u' : 'd';
    const [lx, ly] = pts[pts.length - 1];
    return `<g class="${cls} ${dir}"><path d="M${pts.map((p) => p.join(' ')).join(' ')}"/><circle cx="${lx}" cy="${ly}" r="3"/></g>`;
  }).join('');
  return `<svg class="sk" viewBox="-4 -4 108 36" role="img" aria-label="${esc(label)}">${gs}</svg>`;
}

/** Ticker tape: the top names of the latest year, girls and boys alternating. JS clones it for the loop. */
function tickerSection(model, h, L, li, n = 12) {
  const items = [];
  for (let k = 0; k < n; k++) for (const sex of ['F', 'M']) {
    const slug = model.ranked[sex][li][k];
    if (slug) items.push([slug, sex, k + 1]);
  }
  const lis = items.map(([slug, sex, rk]) => {
    const r = model.names.get(slug), arr = r[sex];
    const ch = change(arr[li], arr[li - 1], L - 1, h.fmt);
    const sexw = h.SEX[sex];
    const label = `${r.name}, number ${rk} for ${sexw}: ${h.fmt(arr[li])} babies were born in ${L}, ${ch.w}`;
    return `<li><a class="tk-i" href="${h.esc(h.nameHref(model, slug))}" aria-label="${h.esc(label)}"><span class="tk-a"><span class="ser tk-n">${h.esc(r.name)}</span><span class="tk-c ${ch.c}">${ch.t}</span></span><span class="tk-b">${h.fmt(arr[li])} <span class="tk-x">${sex === 'F' ? 'Girls' : 'Boys'} #${rk}</span></span>${spark(arr, li, label, h.esc, [RANGES[1]])}</a></li>`;
  }).join('');
  return `<section class="tk tk-bar" aria-label="Name ticker: top names of ${L} with the change from ${L - 1}">
<div class="tk-in"><div class="tk-lab" aria-hidden="true">${L}<br>vs ${L - 1}</div>
<div class="tk-vp" id="tk-vp"><ul class="tk-tr" id="tk-tr">${lis}</ul></div>
<button type="button" class="tk-btn" id="tk-btn" hidden>Pause</button></div>
</section>`;
}

/** Range buttons (shown by ticker.js; without JS the default range stays). */
function rangeGroup(def, label) {
  return `<div class="mk-rng" role="group" aria-label="${label}" hidden>${RANGES.map(([, cls, t]) => `<button type="button" data-r="${cls}" aria-pressed="${cls === def}">${t}</button>`).join('')}</div>`;
}

/** Year slider (synced across the page by ticker.js). */
function slider(id, F0, L, label) {
  return `<div class="mk-sl"><label for="${id}" class="mk-sll">${label}</label><input type="range" id="${id}" class="mk-yr" min="${F0}" max="${L}" step="1" value="${L}" data-yr><output for="${id}" class="ser mk-out">${L}</output></div>`;
}

/** Large stock-style area chart for one name: one layer per range, HTML labels over a stretched SVG. */
function featuredCard(model, h, slug, sex, L, li, F0, k) {
  const r = model.names.get(slug), arr = r[sex];
  const H = 100, PT = 24, PB = 14;
  const fmt = h.fmt;
  const layers = RANGES.map(([n, cls]) => {
    const [s, e] = span(arr, n, li);
    const idx = sample(arr, s, e, 200);
    const { pts, mn, mx, X, Yv, rd } = coords(arr, idx, s, e, 1000, H, PT, PB, 1);
    const line = 'M' + pts.map((p) => p.join(' ')).join(' ');
    const dir = arr[e] >= arr[s] ? 'u' : 'd';
    let pk = s, lo = -1;
    for (let i = s; i <= e; i++) { if (arr[i] > arr[pk]) pk = i; if (arr[i] > 0 && (lo < 0 || arr[i] < arr[lo])) lo = i; }
    const pos = (i) => `left:${rd(X(i) / 10)}%;top:${rd(Yv(arr[i]))}%`;
    const side = (i) => { const x = X(i) / 10; return x > 82 ? ' rt' : x < 18 ? ' lt' : ''; };
    // A low point near either edge puts its tag above the point, so it never covers the axis year under it.
    const lowTag = lo >= 0 && lo !== pk && mx !== mn
      ? `<span class="mk-dot lo" style="${pos(lo)}"></span><span class="mk-tag lo${side(lo) ? ' up' + side(lo) : ''}" style="${pos(lo)}">Low ${F0 + lo}: ${fmt(arr[lo])}</span>` : '';
    return `<div class="mk-ly ${cls} ${dir}" data-s="${F0 + s}" data-e="${F0 + e}" data-mn="${mn}" data-mx="${mx}">
<svg viewBox="0 0 1000 ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="${line} L1000 ${H} L0 ${H}Z"/><path class="ln" d="${line}"/></svg>
<span class="mk-dot pk" style="${pos(pk)}"></span><span class="mk-tag pk${side(pk)}" style="${pos(pk)}">Peak ${F0 + pk}: ${fmt(arr[pk])}</span>${lowTag}
<span class="mk-dot now" style="${pos(e)}"></span>
<span class="mk-ax l">${F0 + s}</span><span class="mk-ax r">${F0 + e}</span></div>`;
  }).join('');
  const ch = change(arr[li], arr[li - 1], L - 1, fmt);
  const rk = r.rank?.[sex]?.[li] || 1;
  const label = `Babies named ${r.name} each year (${h.SEX[sex]}, as recorded by SSA). Peak in ${r.peakYear}. In ${L}, ${fmt(arr[li])} babies were born, ${ch.w}.`;
  return `<div class="s6 card mk-feat mk-scope" data-range="ra" data-k="${k}" aria-labelledby="mk-fh">
<div class="mk-ft">
<div class="mk-fl"><div class="hm-k">Chart of the hour</div><h2 class="ser mk-fn" id="mk-fh"><a href="${h.esc(h.nameHref(model, slug))}">${h.esc(r.name)}</a></h2><div class="small mk-fs" data-f="s">#1 name for ${h.SEX[sex]} in ${L}</div><div class="small mk-tm" hidden><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.5V8l2.5 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span aria-hidden="true">New name in <span class="mk-tmv">--:--</span></span><span class="sm-sr">A new name every hour.</span></div></div>
<div class="mk-fq"><div class="ser mk-fv" data-f="v">${fmt(arr[li])}</div><div class="mk-c ${ch.c}" data-f="c">${ch.t}</div><div class="small mk-fy" data-f="y">babies in ${L}, rank #${fmt(rk)}</div></div>
</div>
<div class="mk-bar">${rangeGroup('ra', `Chart range for ${h.esc(r.name)}`)}<span class="small mk-src" data-f="src">${h.SEX[sex][0].toUpperCase() + h.SEX[sex].slice(1)}, as recorded by SSA</span></div>
<div class="mk-fc" role="img" aria-label="${h.esc(label)}">${layers}<span class="mk-cur" hidden><span></span></span></div>
${slider('mk-y1', F0, L, 'Slide to a year')}
</div>`;
}

/** Compact per-year counts and ranks (delta, base 36) for the names on the board, read by ticker.js. */
function marketData(model, list, F0) {
  const n = list.map(([slug, sex]) => {
    const r = model.names.get(slug), a = r[sex], rk = r.rank?.[sex];
    let s = 0;
    while (s < a.length - 1 && !a[s]) s++;
    const c = [], q = [];
    let pc = 0, pq = 0;  // delta encoded: each value minus the one before, base 36
    for (let i = s; i < a.length; i++) {
      const v = a[i], w = rk ? rk[i] : 0;
      c.push((v - pc).toString(36)); q.push((w - pq).toString(36)); pc = v; pq = w;
    }
    return { m: r.name, x: sex === 'F' ? 'girls' : 'boys', o: F0 + s, c: c.join(','), r: q.join(',') };
  });
  return `<script type="application/json" id="mk-data">${JSON.stringify({ n }).replace(/</g, '\\u003c')}</script>`;
}

/** One stock-board row (rank, name, sparkline, babies, change). data-k points into mk-data. */
function boardRow(model, h, slug, sex, L, li, rank, k, extra = '') {
  const r = model.names.get(slug), arr = r[sex];
  const ch = change(arr[li], arr[li - 1], L - 1, h.fmt);
  const label = `${r.name}, ${h.fmt(arr[li])} babies in ${L}, ${ch.w}`;
  const aria = `${rank}. ${r.name}: ${h.fmt(arr[li])} babies were born in ${L}, ${ch.w}`;
  return `<a class="row mk-r" href="${h.esc(h.nameHref(model, slug))}"${k >= 0 ? ` data-k="${k}"` : ''} aria-label="${h.esc(aria)}"><span class="rk" data-f="r">${rank}</span><span class="ser name mk-nm">${h.esc(r.name)}</span>${spark(arr, li, label, h.esc)}<span class="mk-v" data-f="v">${h.fmt(arr[li])}</span><span class="mk-c ${ch.c}" data-f="c">${extra || ch.t}</span></a>`;
}


/* ---------- Chart of the hour: pool of names fetched by ticker.js (data/hour-pool.json) ---------- */
const POOL_PER_SEX = 180;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Deterministic pool: names with a page and at least 40 years in the top 1,000 for their main sex, picked
    round-robin across peak eras (old favorites to recent risers), girls and boys alternating (even index girls).
    Entry: [slug, name, 0 girls | 1 boys, first year index, per-year counts delta encoded, rank in the latest year]. */
function hourPool(model, F0, li) {
  const cuts = [1920, 1950, 1980, 2005].map((y) => y - F0);
  const buckets = { F: [[], [], [], [], []], M: [[], [], [], [], []] };
  for (const slug of [...model.pageSlugs].sort()) {
    const r = model.names.get(slug);
    if (!r) continue;
    const sex = (r.totalF || 0) >= (r.totalM || 0) ? 'F' : 'M';
    const a = r[sex], rk = r.rank?.[sex];
    if (!a || !rk) continue;
    let yrs = 0, pk = 0;
    for (let i = 0; i < a.length; i++) { if (rk[i] >= 1 && rk[i] <= 1000) yrs++; if (a[i] > a[pk]) pk = i; }
    if (yrs < 40) continue;
    let era = 0;
    while (era < cuts.length && pk >= cuts[era]) era++;
    buckets[sex][era].push({ slug, r, a, rk, tot: sex === 'F' ? r.totalF : r.totalM });
  }
  const pick = (sex) => {
    const bs = buckets[sex].map((b) => b.sort((x, y) => y.tot - x.tot || (x.slug < y.slug ? -1 : 1)));
    const out = [];
    for (let k = 0; out.length < POOL_PER_SEX && bs.some((b) => b.length > k); k++) {
      for (const b of bs) if (b[k] && out.length < POOL_PER_SEX) out.push(b[k]);
    }
    return out;
  };
  const F = pick('F'), M = pick('M'), n = Math.min(F.length, M.length);
  const list = [];
  for (let i = 0; i < n; i++) list.push([F[i], 0], [M[i], 1]);
  const N = list.length;
  let S = Math.round(N * 0.618) | 1;
  while (gcd(S, N) !== 1) S += 2;
  const rows = list.map(([e, x]) => {
    let s = 0;
    while (s < li && !e.a[s]) s++;
    const c = [];
    let p = 0;
    for (let i = s; i <= li; i++) { c.push(e.a[i] - p); p = e.a[i]; }
    return [e.slug, e.r.name, x, s, c, e.rk[li] || 0];
  });
  return { N, S, json: JSON.stringify({ o: F0, s: S, n: rows }) };
}

export function render(model, h) {
  const { latestYear: L, firstYear: F0, Y } = model;
  const li = Y - 1;
  const rec = (s) => model.names.get(s);
  const cnt = (slug, sex, i = li) => { const a = rec(slug)?.[sex]; return a ? a[i] : 0; };
  const both = (slug, i) => cnt(slug, 'F', i) + cnt(slug, 'M', i);
  const href = (slug) => h.esc(h.nameHref(model, slug));
  const f1 = model.ranked.F[li][0], m1 = model.ranked.M[li][0];

  // ---------- hero ----------
  // Board list (top 10 girls then top 10 boys); the featured chart is the bigger of the two #1 names.
  const board = [...model.ranked.F[li].slice(0, 10).map((x) => [x, 'F']), ...model.ranked.M[li].slice(0, 10).map((x) => [x, 'M'])];
  const featM = cnt(m1, 'M') > cnt(f1, 'F');
  const figure = featuredCard(model, h, featM ? m1 : f1, featM ? 'M' : 'F', L, li, F0, featM ? board.findIndex(([, sx]) => sx === 'M') : 0);

  // Curve names: this year's #1 girl and boy, then classics with an old peak.
  const curveSlugs = [];
  for (const s of [f1, m1, 'dorothy', 'jennifer', 'linda', 'michael', model.ranked.F[li][1]]) {
    if (s && rec(s) && !curveSlugs.includes(s) && curveSlugs.length < 5) curveSlugs.push(s);
  }

  // "Pick a name" segmented row inside the curve card: it switches the panel right under it.
  const tries = curveSlugs.map((s, i) =>
    `<a class="hm-pick-b${i === 0 ? ' on' : ''}" href="${href(s)}" data-curve="${i}" data-slug="${h.esc(s)}">${h.esc(rec(s).name)}</a>`).join('');
  // Plain links to name pages under the hero search (not the curve control).
  const exSlugs = ['mary', 'james', 'emma', 'william', 'ava', 'noah'].filter((s) => rec(s) && !curveSlugs.includes(s)).slice(0, 3);
  const exLinks = exSlugs.map((s) => `<a href="${href(s)}">${h.esc(rec(s).name)}</a>`).join(', ');

  const hero = `<section class="sec g12 hm-hero" aria-labelledby="hm-h1">
<div class="s6 hm-hero-t">
<div class="eyebrow">US baby names · ${F0} → ${L}</div>
<h1 class="ser h1" id="hm-h1">Every name,<br><span class="hm-y">every year</span><br>since ${F0}.</h1>
<p class="lede">Type a first name and watch ${Y} years unfold: how many babies got it, when it peaked, and how it is doing now.</p>
<div class="big-search hm-search" id="search" data-first="${F0}" data-latest="${L}">
<form action="/" method="get" role="search" class="hm-form">
<label class="sm-sr" for="q">Search any first name</label>
<input id="q" name="q" type="search" class="ser" placeholder="Olivia, Liam…" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="search"
 role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="suggest">
<button type="submit">Search</button>
</form>
<ul id="suggest" class="suggest" role="listbox" aria-label="Matching names" hidden></ul>
</div>
${exLinks ? `<p class="small hm-exl">Or open a name page: ${exLinks}.</p>` : ''}
<div id="result" class="result" aria-live="polite"></div>
</div>
${figure}
<script>${FEAT_RESTORE}</script>
</section>`;

  // ---------- popularity curve ----------
  const curve = (slug, i) => {
    const r = rec(slug);
    const vals = [];
    for (let k = 0; k < Y; k++) vals.push(both(slug, k));
    const max = Math.max(1, ...vals);
    const X = (k) => (Y > 1 ? (k / (Y - 1)) * 1000 : 500);
    const pts = vals.map((v, k) => `${X(k).toFixed(1)} ${(212 - (v / max) * 180).toFixed(1)}`);
    const line = 'M' + pts.join(' L');
    const area = line + ' L1000 212 L0 212 Z';
    const pk = r.peakYear - F0, px = X(pk);
    const anchor = px > 820 ? 'end' : px < 160 ? 'start' : 'middle';
    const now = both(slug, li);
    const sex = cnt(slug, 'F') >= cnt(slug, 'M') ? 'F' : 'M';
    const rk = r.rank?.[sex]?.[li] || (now ? model.ranked[sex][li].indexOf(slug) + 1 : 0);
    const mid = Math.round((F0 + L) / 2);
    const label = `Babies named ${r.name} each year, ${F0} to ${L}. Peak in ${r.peakYear} with ${h.fmt(r.peakCount)} babies.`;
    const rks = [];
    for (let k = 0; k < Y; k++) rks.push(r.rank?.[sex]?.[k] || (cnt(slug, sex, k) ? model.ranked[sex][k].indexOf(slug) + 1 : 0));
    return `<div class="hm-cv" data-curve-panel="${i}"${i ? ' hidden' : ''} data-max="${max}" data-v="${enc(vals)}" data-rk="${enc(rks)}">
<div class="hm-cv-top">
<div><div class="ser big hm-cv-name">${h.esc(r.name)}</div></div>
<div class="hm-stats">
<div class="hm-st"><div class="hm-st-k" data-f="yk">${L}</div><div class="ser hm-st-v" data-f="yv">${now ? h.fmt(now) : 'None'}</div></div>
<div class="hm-st y"><div class="hm-st-k">Rank</div><div class="ser hm-st-v" data-f="rv">${rk ? '#' + h.fmt(rk) : 'Unranked'}</div></div>
<div class="hm-st p"><div class="hm-st-k">Peak</div><div class="ser hm-st-v">${r.peakYear}</div></div>
</div>
</div>
<svg class="hm-svg" viewBox="0 -16 1000 256" role="img" aria-label="${h.esc(label)}">
<line x1="0" y1="212" x2="1000" y2="212" stroke="#1E1E1E" stroke-width="3" stroke-linecap="round"/>
<path d="${area}" fill="#F39A2B"/><path d="${line}" fill="none" stroke="#1E1E1E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="${px.toFixed(1)}" cy="32" r="11" fill="#E84B3A" stroke="#1E1E1E" stroke-width="3"/>
<text class="hm-pk" x="${px.toFixed(1)}" y="10" text-anchor="${anchor}">Peak ${r.peakYear}</text>
<text class="hm-ax" x="0" y="238">${F0}</text><text class="hm-ax" x="500" y="238" text-anchor="middle">${mid}</text><text class="hm-ax" x="1000" y="238" text-anchor="end">${L}</text>
</svg>
<div class="small hm-cv-foot"><span>Since ${r.first}: <strong>${h.fmt(r.total)}</strong> babies were born named ${h.esc(r.name)}${r.totalF && r.totalM ? ` (${h.fmt(r.totalF)} girls, ${h.fmt(r.totalM)} boys, as recorded by SSA)` : ''}.</span><a href="${href(slug)}">Every year for ${h.esc(r.name)} →</a></div>
</div>`;
  };
  const curveSec = `<section class="sec hm-curve" aria-labelledby="cv-h">
<div class="card hm-cv-card">
<div class="hm-cv-head"><h2 class="hm-k hm-cv-k" id="cv-h">Babies per year</h2>
<div class="hm-pick"><span class="hm-pick-l" id="cv-pick">Pick a name</span><div class="hm-tries" role="group" aria-labelledby="cv-pick">${tries}</div></div></div>
<div id="hm-curve" data-first="${F0}" data-last="${L}">${curveSlugs.map(curve).join('')}</div></div>
<script>${CURVE_RESTORE}</script>
</section>`;

  // ---------- top 10 ----------
  const head = (last) => `<div class="mk-hd" aria-hidden="true"><span class="rk">Rank</span><span class="mk-nm">Name</span><span class="mk-hs">Trend</span><span class="mk-v"${last ? '' : ' data-f="yl"'}>${L}</span><span class="mk-c"${last ? '' : ' data-f="pl"'}>${last || `vs ${L - 1}`}</span></div>`;
  const listCard = (sex, title) => {
    const rows = board.map(([s, sx], k) => (sx === sex ? boardRow(model, h, s, sex, L, li, model.ranked[sex][li].indexOf(s) + 1, k) : '')).join('');
    return `<div class="card hm-list mk-list"><h3 class="hm-lh"><span class="mk-sw ${sex === 'F' ? 'f' : 'm'}" aria-hidden="true"></span>${title}</h3>${head()}<div class="hm-rows">${rows}</div></div>`;
  };
  const top10 = `<section class="sec mk-scope mk-board" data-range="r30" aria-labelledby="top-h">
<div class="hm-sh"><div><div class="hm-k">Name market</div><h2 class="ser h2" id="top-h">Top 10 of ${L}</h2></div><a class="pill" href="/year/${L}/">All of ${L} →</a></div>
<div class="mk-ctl">${slider('mk-y2', F0, L, 'Show year')}${rangeGroup('r30', 'Chart range for the top 10')}</div>
<div class="g2 hm-g">${listCard('F', 'Girls')}${listCard('M', 'Boys')}</div>
<p class="small hm-foot">The top 10 of ${L}. Slide the year to see how many babies were born with each name that year, its rank that year and the change from the year before. Lines show the chosen range, the dot is ${L}. From Social Security card applications; girls and boys as recorded by SSA.</p>
<p class="sm-sr" aria-live="polite" id="mk-live"></p>
${marketData(model, board, F0)}
</section>`;

  // ---------- risers + birthday ----------
  const riseRows = (sex) => risers(model, sex, li).map((r, i) =>
    boardRow(model, h, r.slug, sex, L, li, i + 1, -1, `${TRI.u} +${h.fmt(r.gain)}`)).join('');
  const topRiser = (() => {
    const a = risers(model, 'F', li, 1)[0], b = risers(model, 'M', li, 1)[0];
    return Math.max(a?.gain || 0, b?.gain || 0);
  })();
  const riseBday = `<section class="sec g12 hm-rb">
${L > F0 ? `<div class="card s7 hm-rise mk-scope" data-range="r30" aria-labelledby="rise-h">
<input type="radio" class="sm-r hm-rf" name="rise-sex" id="rise-f" checked>
<input type="radio" class="sm-r hm-rm" name="rise-sex" id="rise-m">
<div class="hm-rh"><h2 class="ser hm-h2c" id="rise-h">Fastest risers</h2>
<div class="seg sm-seg hm-seg" role="group" aria-label="Show risers for"><label for="rise-f" class="hm-lf">Girls</label><label for="rise-m" class="hm-lm">Boys</label></div></div>
${head('Gain')}
<div class="hm-rl hm-f">${riseRows('F')}</div>
<div class="hm-rl hm-m">${riseRows('M')}</div>
<p class="small hm-cap">Biggest gain in babies from ${L - 1} to ${L}, among each year's top 1,000. <a href="/rising/">Rising and falling →</a></p>
</div>` : ''}
<div class="card ${L > F0 ? 's5' : 's12'} bday hm-bday" aria-labelledby="bday-h">
<div class="hm-k pk">Birthday counter</div>
<h2 class="ser hm-h2c" id="bday-h">Who turns 18, 30, 40… today</h2>
<div id="bday-strip"><div class="bday-skel"></div><div class="bday-skel"></div><div class="bday-skel"></div></div>
<noscript><p class="small">The birthday counter uses JavaScript and your device's date. See <a href="/turning/">names by age</a> instead.</p></noscript>
<a href="/turning/" class="pill dark hm-allages">All ages, 1 to 100 →</a>
</div>
</section>`;

  // ---------- born the same year ----------
  const exY = Math.max(F0, L - 30), exI = exY - F0;
  let exSlug = rec('jennifer') && both('jennifer', exI) ? 'jennifer' : model.ranked.F[exI]?.[0];
  const exSex = cnt(exSlug, 'F', exI) >= cnt(exSlug, 'M', exI) ? 'F' : 'M';
  const exRank = rec(exSlug)?.rank?.[exSex]?.[exI] || (model.ranked[exSex][exI].indexOf(exSlug) + 1);
  const born = `<section class="sec" aria-labelledby="same-h">
<div class="card hm-born">
<div>
<div class="hm-k gr">Born the same year as you</div>
<h2 class="ser hm-h2b" id="same-h">How many babies got your name?</h2>
<form id="same-form" class="hm-bform">
<label class="sm-sr" for="same-name">First name</label><input id="same-name" type="text" class="fld" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="${h.esc(rec(exSlug).name)}">
<div class="hm-yr" role="group" aria-label="Birth year"><button type="button" class="hm-yb" data-step="-1" aria-label="One year earlier">&minus;</button><label class="sm-sr" for="same-year">Birth year, ${F0} to ${L}</label><input id="same-year" class="fld hm-yi" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" value="${exY}" data-min="${F0}" data-max="${L}"><button type="button" class="hm-yb" data-step="1" aria-label="One year later">+</button></div>
<button class="btn" type="submit">Count</button>
</form>
</div>
<div class="hm-ex">
<div id="same-out" class="same-out" aria-live="polite"><div class="hm-k">Example</div>
<div class="ser hm-ex-n">${h.fmt(both(exSlug, exI))}</div>
<div class="hm-ex-t">babies named <a href="${href(exSlug)}">${h.esc(rec(exSlug).name)}</a> were born in ${exY}${exRank ? `, ranked #${h.fmt(exRank)} for ${h.SEX[exSex]} that year` : ''}.</div></div>
</div>
</div>
</section>`;

  // ---------- explore ----------
  const nStates = model.states ? model.states.size : 51;
  const tiles = [
    ['/year/', `${F0}→`, 'By year', `Top names for every year since ${F0}`, 'c'],
    ['/state/', String(nStates), 'By state', 'What each state names its babies', 'y'],
    ['/rising/', topRiser ? '+' + h.fmt(topRiser) : '+', 'Rising', 'Climbers, drops and comebacks', 's'],
    ['/rare/', '&lt;20', 'Rare names', 'Fewer than 20 babies last year', 'p'],
    ['/turning/', '1 to 100', 'Turning', 'Top names by age', 'm'],
    ['/quiz/', '?', 'Decade quiz', 'Guess when a name peaked', 'd'],
  ].map(([u, n, t, d, c]) => `<a class="tile hm-tile ${c}" href="${u}"><span class="ser hm-tn">${n}</span><span><span class="hm-tt">${t}</span><span class="hm-td">${d}</span></span></a>`).join('');
  const explore = `<section class="sec" aria-labelledby="ex-h"><h2 class="ser h2" id="ex-h">Explore</h2><nav class="g6 hm-tiles" aria-labelledby="ex-h">${tiles}</nav></section>`;

  // ---------- boys vs girls ----------
  const bvM = model.totals.M, bvF = model.totals.F;
  const bvMax = Math.max(...Array.from(bvM), ...Array.from(bvF));
  const bvPts = (arr) => Array.from(arr, (v, i) => `${(i / (Y - 1) * 600).toFixed(1)},${(150 - v / bvMax * 140).toFixed(1)}`).join(' ');
  const bvRatio = (bvM[li] / bvF[li] * 100).toFixed(1);
  const bvs = `<section class="sec" aria-labelledby="bv-h">
<div class="card hm-bv">
<div class="hm-bv-txt">
<div class="hm-k">Boys vs girls</div>
<h2 class="ser hm-h2b" id="bv-h">Babies born by sex, ${F0} to ${L}</h2>
<div class="hm-bv-n">
<div><div class="ser hm-bv-big" data-f="m">${h.fmt(bvM[li])}</div><div class="hm-fb"><span class="hm-bv-dot b" aria-hidden="true"></span>boys born in <span data-f="y">${L}</span></div></div>
<div><div class="ser hm-bv-big" data-f="g">${h.fmt(bvF[li])}</div><div class="hm-fb"><span class="hm-bv-dot g" aria-hidden="true"></span>girls born in <span data-f="y">${L}</span></div></div>
<div><div class="ser hm-bv-big" data-f="r">${bvRatio}</div><div class="hm-fb">boys per 100 girls in <span data-f="y">${L}</span></div></div>
</div>
<p class="hm-fb">As recorded by SSA. <a class="btn hm-bv-go" href="/boys-vs-girls/">See every year</a></p>
</div>
<div class="hm-bv-chart" role="img" aria-label="Chart of boys and girls born each year, ${F0} to ${L}, as recorded by SSA." data-first="${F0}" data-max="${bvMax}" data-m="${enc(bvM)}" data-g="${enc(bvF)}">
<svg viewBox="0 0 600 160" width="100%" height="150" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline class="g" fill="none" stroke="#D25C8C" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${bvPts(bvF)}"/><polyline class="b" fill="none" stroke="#2F64C8" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${bvPts(bvM)}"/></svg>
<span class="hm-bv-ax" aria-hidden="true"><span>${F0}</span><span>${L}</span></span>
</div>
</div>
</section>`;

  // ---------- quick facts ----------
  let allTop = null, babies = 0;
  for (const r of model.names.values()) if (!allTop || r.total > allTop.total) allTop = r;
  for (let i = 0; i < Y; i++) babies += model.totals.F[i] + model.totals.M[i];
  const latestPairs = model.ranked.F[li].length + model.ranked.M[li].length;
  const fact = (a, b) => `<div><div class="ser hm-fa">${a}</div><div class="hm-fb">${b}</div></div>`;
  const facts = `<section class="sec" aria-labelledby="facts-h">
<h2 class="sm-sr" id="facts-h">Quick facts</h2>
<div class="card g4 hm-facts">
${fact(short(babies), `babies counted, ${F0} to ${L}`)}
${fact(h.fmt(model.names.size), 'different names')}
${fact(`<a href="${href(allTop.slug)}">${h.esc(allTop.name)}</a>`, `most common since ${F0}: ${h.fmt(allTop.total)} babies`)}
${fact(h.fmt(latestPairs), `name and sex pairs recorded in ${L}`)}
</div>
<p class="small hm-foot">In ${L}, ${h.nameLink(model, f1)} was the #1 name for girls with ${h.fmt(cnt(f1, 'F'))} babies and ${h.nameLink(model, m1)} was #1 for boys with ${h.fmt(cnt(m1, 'M'))} babies. ${h.fmt(model.totals.F[li])} girls and ${h.fmt(model.totals.M[li])} boys were born in ${L}, as recorded by SSA. Names given to fewer than 5 babies in a year are not included by SSA. Spellings are counted separately. <a href="/about/">About the data</a></p>
</section>`;

  const map = stateMapSection(model, h, { title: 'Every state, its favorite name', id: 'hmap' });
  const body = hero + curveSec + bvs + map + top10 + riseBday + born + explore + facts + tickerSection(model, h, L, li);

  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'NameSince',
    url: 'https://namesince.com/',
    description: `Every US baby name since ${F0}, from Social Security card applications.`,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: 'https://namesince.com/?q={search_term_string}' },
      'query-input': 'required name=search_term_string',
    },
  };

  const html = h.layout({
    title: `NameSince: every US baby name since ${F0}`,
    description: `How popular is your name? See every US baby name from ${F0} to ${L}: yearly counts, peak year, top names of ${L}, fastest risers, each state's favorite and a birthday counter.`,
    canonical: '/',
    bodyClass: 'home',
    head: `<link rel="stylesheet" href="/assets/p-home.css">\n<link rel="stylesheet" href="/assets/p-statemap.css">\n<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>`,
    body,
    scripts: ['/assets/search.js', '/assets/birthday.js', '/assets/scrub.js', '/assets/ticker.js'],
  });
  const hp = hourPool(model, F0, li);
  return [{ path: 'index.html', url: '/', html, lastmod: model.dataDate },
    { path: 'data/hour-pool.json', html: hp.json, sitemap: false }];
}
