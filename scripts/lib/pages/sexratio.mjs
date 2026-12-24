// /boys-vs-girls/: boys and girls born each year as recorded by SSA, and boys per 100 girls.
// Totals are model.totals (all names for each sex after the junk filter), the same numbers the home and year pages use.
// Server-rendered SVG charts work without JS; src/assets/sexratio.js adds the 10Y / 30Y / ALL range, the year slider and stock-chart scrubbing (scrub.js).
import { niceTicks } from '../chart.mjs';

const PCSS = '<link rel="stylesheet" href="/assets/p-sexratio.css">';
const RANGES = [['r10', '10Y', 10], ['r30', '30Y', 30], ['ra', 'ALL', 0]];
const T = 8, B = 88; // plot top / bottom, % of chart height
const r2 = (n) => Math.round(n * 100) / 100;
const ratio = (m, f) => (f ? (m * 100) / f : 0);
const r1s = (n) => n.toFixed(1);

function compactTick(v) {
  if (!v) return '0';
  if (v >= 1e6) return r2(v / 1e6) + 'M';
  if (v >= 1e3) return Math.round(v / 1e3) + 'K';
  return String(v);
}

/** One line chart. s0 = first year index shown, k = number of years shown. */
function lineChart({ first, s0, k, series, lo, hi, ticks, tickFmt, ref, title, desc, cls }) {
  const span = Math.max(k - 1, 1);
  const X = (i) => r2((i / span) * 100);
  const Yp = (v) => r2(T + (1 - (v - lo) / (hi - lo)) * (B - T));
  const yu = (v) => Math.round((1 - (v - lo) / (hi - lo)) * 1000);
  const last = first + s0 + k - 1;
  const xstep = span > 100 ? 20 : span > 25 ? 5 : 2;
  const o = [];
  o.push(`<svg class="sr-svg ${cls || ''}" width="100%" role="img" aria-label="${title}" data-s="${first + s0}" data-e="${last}" data-lo="${lo}" data-hi="${hi}" font-family="Inter,system-ui,sans-serif">`);
  o.push(`<desc>${desc}</desc>`);
  o.push('<g class="sr-grid">');
  for (const v of ticks) if (v !== lo) o.push(`<line x2="100%" y1="${Yp(v)}%" y2="${Yp(v)}%"/>`);
  o.push('</g>');
  if (ref != null) o.push(`<line class="sr-ref" x2="100%" y1="${Yp(ref)}%" y2="${Yp(ref)}%"/>`);
  o.push(`<svg y="${T}%" width="100%" height="${B - T}%" viewBox="0 0 ${span} 1000" preserveAspectRatio="none" overflow="visible" style="overflow:visible">`);
  for (const s of series) {
    let d = '';
    for (let i = 0; i < k; i++) d += `${i ? 'L' : 'M'}${i},${yu(s.vals[s0 + i])}`;
    o.push(`<path class="sr-l ${s.cls}" d="${d}" vector-effect="non-scaling-stroke"/>`);
  }
  o.push('</svg>');
  o.push('<g class="sr-ax">');
  for (const v of ticks) if (v !== lo) o.push(`<text y="${Yp(v)}%" dy="-5">${tickFmt(v)}</text>`);
  o.push('</g>');
  o.push(`<line class="sr-base" x2="100%" y1="${B}%" y2="${B}%"/>`);
  o.push('<g class="sr-ax sr-x">');
  const x0 = Math.ceil((first + s0) / xstep) * xstep;
  for (let y = x0, j = 0; y <= last; y += xstep, j++) {
    const p = X(y - first - s0);
    const anchor = p < 4 ? 'start' : p > 96 ? 'end' : 'middle';
    o.push(`<text${j % 2 ? ' class="x2"' : ''} x="${p}%" y="100%" dy="-2" text-anchor="${anchor}">${y}</text>`);
  }
  o.push('</g>');
  // direct end labels, kept apart
  if (series.length > 1) {
    const ends = series.map((s) => ({ s, y: Yp(s.vals[s0 + k - 1]) - 3.5 }));
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 7) ends[i].y = ends[i - 1].y + 7;
    o.push('<g class="sr-end" text-anchor="end">');
    for (const e of ends) o.push(`<text x="100%" y="${r2(Math.max(5, Math.min(e.y, B - 2)))}%">${e.s.label}</text>`);
    o.push('</g>');
  } else if (ref != null) {
    o.push(`<text class="sr-reft" x="100%" y="${Yp(ref)}%" dy="16" text-anchor="end">100 = as many boys as girls</text>`);
  }
  o.push(`<line class="sr-mark" x1="100%" x2="100%" y1="${T}%" y2="${B}%"/>`);
  o.push('</svg>');
  return o.join('');
}

export function render(model, h) {
  const { firstYear: F0, latestYear: L, Y } = model;
  const M = Array.from(model.totals.M), Fv = Array.from(model.totals.F);
  const R = M.map((m, i) => ratio(m, Fv[i]));
  const li = Y - 1;
  const fmt = h.fmt;

  // facts
  const moreBoysFrom = (() => { let y = L; for (let i = li; i >= 0 && M[i] > Fv[i]; i--) y = F0 + i; return y; })();
  const girlYears = [];
  for (let i = 0; i < Y; i++) if (Fv[i] >= M[i]) girlYears.push(F0 + i);
  const early = [];
  for (let i = 0; i < Y && F0 + i < girlYears[0]; i++) early.push(F0 + i);
  const last10 = R.slice(-10);
  const lo10 = Math.min(...last10), hi10 = Math.max(...last10), avg10 = last10.reduce((a, b) => a + b, 0) / last10.length;
  let maxR = 0, maxRi = 0, minR = 1e9, minRi = 0;
  for (let i = 0; i < Y; i++) { if (R[i] > maxR) { maxR = R[i]; maxRi = i; } if (R[i] < minR) { minR = R[i]; minRi = i; } }
  const peakI = M.reduce((b, v, i) => (v + Fv[i] > M[b] + Fv[b] ? i : b), 0);

  // main chart: one layer per range
  const layers = RANGES.map(([cls, , n]) => {
    const k = n ? Math.min(n, Y) : Y, s0 = Y - k;
    let max = 0;
    for (let i = s0; i < Y; i++) max = Math.max(max, M[i], Fv[i]);
    const { top, ticks } = niceTicks(max, 5);
    const svg = lineChart({
      first: F0, s0, k, lo: 0, hi: top, ticks, tickFmt: compactTick, cls: 'sr-main-svg',
      series: [{ vals: M, cls: 'boys', label: 'Boys' }, { vals: Fv, cls: 'girls', label: 'Girls' }],
      title: `Boys and girls born each year, ${F0 + s0} to ${L}, as recorded by SSA`,
      desc: `In ${L}, ${fmt(M[li])} boys and ${fmt(Fv[li])} girls were born, as recorded by SSA. Boys have outnumbered girls in the data every year since ${moreBoysFrom}.`,
    });
    return `<div class="sr-layer ${cls}" data-r="${cls}">${svg}</div>`;
  }).join('');

  const rlo = Math.floor(minR / 5) * 5, rhi = Math.ceil(maxR / 5) * 5;
  const rticks = [];
  const rstep = rhi - rlo > 50 ? 20 : 10;
  for (let v = 100; v - rstep >= rlo; v -= rstep) rticks.unshift(v - rstep);
  for (let v = 100; v <= rhi; v += rstep) rticks.push(v);
  const ratioSvg = lineChart({
    first: F0, s0: 0, k: Y, lo: rlo, hi: rhi, ticks: rticks, tickFmt: String, ref: 100, cls: 'sr-ratio-svg',
    series: [{ vals: R, cls: 'ratio', label: 'Boys per 100 girls' }],
    title: `Boys per 100 girls each year, ${F0} to ${L}, as recorded by SSA`,
    desc: `From ${r1s(minR)} in ${F0 + minRi} to ${r1s(maxR)} in ${F0 + maxRi}. In ${L}: ${r1s(R[li])} boys per 100 girls.`,
  });

  const diffWords = (i) => {
    const d = M[i] - Fv[i];
    return d > 0 ? `${fmt(d)} more boys` : d < 0 ? `${fmt(-d)} more girls` : 'the same number';
  };
  const readout = (i) => `In <a href="/year/${F0 + i}/">${F0 + i}</a>, ${fmt(M[i])} boys and ${fmt(Fv[i])} girls were born, as recorded by SSA: ${diffWords(i)}, or ${r1s(R[i])} boys per 100 girls.`;

  const data = JSON.stringify({ first: F0, M, F: Fv });
  const rangeBtns = `<div class="seg sr-rng" id="sr-rng" role="group" aria-label="Years shown" hidden>${RANGES.map(([cls, t]) => `<button type="button" data-r="${cls}" aria-pressed="${cls === 'ra'}">${t}</button>`).join('')}</div>`;

  const rows = [];
  for (let i = li; i >= 0; i--) {
    const d = M[i] - Fv[i];
    rows.push(`<tr><th scope="row"><a href="/year/${F0 + i}/">${F0 + i}</a></th><td>${fmt(M[i])}</td><td>${fmt(Fv[i])}</td><td>${d > 0 ? '+' : d < 0 ? '&minus;' : ''}${fmt(Math.abs(d))}</td><td>${r1s(R[i])}</td></tr>`);
  }

  const earlyLine = early.length
    ? `; ${early[0]} to ${early[early.length - 1]} show more boys`
    : '';
  const body = `<section class="sec sr-hero">
<div class="eyebrow">Boys vs girls</div>
<h1 class="ser h1">Boys vs girls <span class="sr-acc">born each year</span></h1>
<p class="lede">How many boys and how many girls were born each year from ${F0} to ${L}, as recorded by SSA from Social Security card applications.</p>
<div class="g3 sr-stats">
<div class="sr-stat boys"><span class="sr-sl">Boys born in ${L}</span><b class="ser">${fmt(M[li])}</b><span class="small">as recorded by SSA</span></div>
<div class="sr-stat girls"><span class="sr-sl">Girls born in ${L}</span><b class="ser">${fmt(Fv[li])}</b><span class="small">as recorded by SSA</span></div>
<div class="sr-stat ratio"><span class="sr-sl">Boys per 100 girls, ${L}</span><b class="ser">${r1s(R[li])}</b><span class="small">${diffWords(li)}</span></div>
</div>
</section>
<section class="sec"><div class="card sr-card" id="sr-main" data-range="ra">
<div class="sr-head"><h2 class="ser sr-h">Boys and girls born each year</h2>
<ul class="sr-key" aria-label="Lines"><li><span class="sr-sw boys" aria-hidden="true"></span>Boys</li><li><span class="sr-sw girls" aria-hidden="true"></span>Girls</li></ul>${rangeBtns}</div>
<figure class="sr-fig">${layers}<figcaption class="small sr-cap">Babies born each year, from Social Security card applications, as recorded by SSA. Names given to fewer than 5 babies in a year are not included by SSA.</figcaption></figure>
<div class="sr-yr" id="sr-yr">
<div class="sr-yr-ctl" id="sr-yr-ctl" hidden>
<div class="sr-yr-top"><label for="sr-yr-in" class="sr-sl">Pick a year</label><output for="sr-yr-in" id="sr-yr-out" class="ser sr-yr-y">${L}</output></div>
<input type="range" class="sr-yr-in" id="sr-yr-in" min="${F0}" max="${L}" step="1" value="${L}" aria-describedby="sr-yr-txt" style="--p:100%">
<p class="small sr-yr-ends"><span>${F0}</span><span>${L}</span></p>
</div>
<div class="sr-ro">
<div class="sr-rv boys"><span class="sr-sl">Boys</span><b class="ser" data-f="m">${fmt(M[li])}</b></div>
<div class="sr-rv girls"><span class="sr-sl">Girls</span><b class="ser" data-f="f">${fmt(Fv[li])}</b></div>
<div class="sr-rv"><span class="sr-sl">Difference</span><b class="ser" data-f="d">${diffWords(li)}</b></div>
<div class="sr-rv"><span class="sr-sl">Boys per 100 girls</span><b class="ser" data-f="r">${r1s(R[li])}</b></div>
</div>
<p class="body sr-yr-txt" id="sr-yr-txt">${readout(li)}</p>
<p class="sr-only" id="sr-yr-live" aria-live="polite"></p>
</div>
</div></section>
<section class="sec"><div class="g12 sr-two">
<div class="s7 card sr-card">
<h2 class="ser sr-h">Boys per 100 girls</h2>
<figure class="sr-fig sr-fig-s">${ratioSvg}<figcaption class="small sr-cap">Above the dashed line at 100, the data has more boys than girls that year. In ${L}: ${r1s(R[li])}.</figcaption></figure>
</div>
<div class="s5 card sr-card sr-notes">
<h2 class="ser sr-h">What the numbers show</h2>
<ul class="sr-list">
<li class="body">Boys have outnumbered girls in the data every year since ${moreBoysFrom}. In the last 10 years (${L - 9} to ${L}) the data shows between ${r1s(lo10)} and ${r1s(hi10)} boys per 100 girls, about ${r1s(avg10)} on average.</li>
<li class="body">From ${girlYears[0]} to ${girlYears[girlYears.length - 1]} the data shows more girls than boys${earlyLine}. The low point is ${F0 + minRi}, with only ${r1s(minR)} boys per 100 girls. This does not mean more girls were born. Social Security cards were first issued in late 1936, and far fewer people born before about 1937 ever applied for a card, so the early counts are small and uneven. Do not read them as real births.</li>
<li class="body">The most babies in one year: ${fmt(M[peakI] + Fv[peakI])} in ${F0 + peakI} (${fmt(M[peakI])} boys, ${fmt(Fv[peakI])} girls).</li>
</ul>
</div>
</div></section>
<section class="sec"><div class="card sr-card">
<h2 class="ser sr-h">How to read this</h2>
<ul class="sr-list">
<li class="body">These are babies as recorded by SSA from Social Security card applications, counted by the sex on the application. They are not official birth statistics.</li>
<li class="body">Names given to fewer than 5 babies in a year are not included by SSA, so every total here is below the real number of US births. Placeholder entries such as Unknown or Baby are removed too.</li>
<li class="body">The ratio for all US births is usually reported at about 105 boys per 100 girls. These files show a little more than that in recent years (about ${r1s(avg10)}); because rare names are left out, they are not a full count of births.</li>
</ul>
<p class="small">More about the data on the <a href="/about/">about page</a>.</p>
</div></section>
<section class="sec"><div class="card sr-card">
<h2 class="ser sr-h" id="sr-every">Every year, ${F0} to ${L}</h2>
<p class="small">Newest first. Difference is boys minus girls. Open a year for its top names.</p>
<div class="sr-scroll" role="region" aria-labelledby="sr-every" tabindex="0">
<table class="sr-tbl"><thead><tr><th scope="col">Year</th><th scope="col">Boys</th><th scope="col">Girls</th><th scope="col">Difference</th><th scope="col">Boys per 100 girls</th></tr></thead>
<tbody>${rows.join('')}</tbody></table>
</div>
</div></section>
<script type="application/json" id="sr-data">${data}</script>`;

  return [{
    path: 'boys-vs-girls/index.html', url: '/boys-vs-girls/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({
      title: `Boys vs girls born each year, ${F0} to ${L} | NameSince`,
      description: `${fmt(M[li])} boys and ${fmt(Fv[li])} girls were born in ${L}, as recorded by SSA: ${r1s(R[li])} boys per 100 girls. See every year since ${F0} on a chart and in a table.`,
      head: PCSS, canonical: '/boys-vs-girls/', body, bodyClass: 'pg-sr', scripts: ['/assets/scrub.js', '/assets/sexratio.js'],
    }),
  }];
}
