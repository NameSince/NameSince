// Build-time inline SVG line chart for a name: babies per year, girls and boys as recorded by SSA.
// nameChart({ first, F, M }, opts) -> '<svg ...>' string. Zero dependencies.
//
// Responsive without scaling text: the outer <svg> has no viewBox; every label, gridline and marker is
// placed in percentages, so text renders at real CSS px at any width. The lines live in a nested
// <svg preserveAspectRatio="none"> (1 unit per year on x, 0..1000 on y) so path data is short relative
// integers; vector-effect keeps strokes a fixed width.
//
// Palette (redesign v2, sun and moon): ink #1E1E1E lines, girls #D25C8C, boys #2F64C8 (same in both themes).
// Theme-dependent colours (card halo, gridlines, axis text, area tints) are CSS custom properties from
// style.css (--surface, --dash, --muted, --tint-pink, --tint-sun) with the colorful value as fallback, so the
// chart still looks right on a page without the tokens. Validated against cream #FFF7E6 and white #FFFFFF:
// girls line 3.5:1 / 3.7:1, boys line 3.7:1 / 3.9:1, ink 15.6:1 / 16.7:1, axis #5C544C 7.0:1 / 7.4:1.
// One drawn series: ink line over a soft tint (pink for girls, light blue for boys), as in the mockup.
// Two series: coloured lines, labelled at their ends.
// The browser layer (src/assets/chart.js) adds the tooltip and the Babies / Rank switch; it finds the
// chart by svg.chart-svg[data-first] and the count layer by g.cnt.

const T = 10, B = 88;           // plot top / bottom, % of chart height (room for peak label, x labels)
const YRES = 1000;              // y resolution inside the nested svg
const NOMINAL_H = 260;          // px, used only to convert label nudges to %
export const COLORS = {
  ink: '#1E1E1E', cream: '#FFF7E6', grid: '#E6D9BE', axis: '#5C544C', peak: '#E84B3A',
  girls: '#D25C8C', boys: '#2F64C8', girlsTint: '#F7BFD6', boysTint: '#C9D8F5',
};
// Theme-following values for inline style (var() is not allowed in presentation attributes).
const V = {
  card: 'var(--surface,#FFF7E6)', grid: 'var(--dash,#E6D9BE)', axis: 'var(--muted,#5C544C)',
  girlsTint: 'fill:var(--tint-pink,#F7BFD6)',
  boysTint: 'fill:#C9D8F5;fill:color-mix(in srgb,var(--tint-sky,#7DA3E8) 45%,var(--surface,#FFF7E6))',
};
const LINE = { girls: COLORS.girls, boys: COLORS.boys };
const TINT = { girls: V.girlsTint, boys: V.boysTint };
const LABEL = { F: 'Girls', M: 'Boys' };
const CLS = { F: 'girls', M: 'boys' };
const HALO = `paint-order:stroke;stroke:${V.card};stroke-width:4px;stroke-linejoin:round;font-size:12px`;

const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const sum = (a) => { let s = 0; if (a) for (let i = 0; i < a.length; i++) s += a[i]; return s; };

/** Round "nice" step (1, 2, 2.5, 5 x 10^k) so that max fits in about `count` gridlines. */
export function niceTicks(max, count = 4) {
  if (!(max > 0)) return { step: 1, top: 1, ticks: [0, 1] };
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return { step, top, ticks };
}

function tickLabel(v, compact) {
  if (!v) return '0';
  if (!compact) return fmt(v);
  if (v >= 1e6) return r1(v / 1e6) + 'M';
  return r1(v / 1e3) + 'K';
}

/** Compact relative path: M0,y then l1,dy steps; flat runs collapse to h. */
function linePath(vals, scale) {
  let d = '';
  let prev = 0;
  let run = 0;
  for (let i = 0; i < vals.length; i++) {
    const y = Math.round((vals[i] || 0) * scale);
    if (i === 0) { d = `M0,${y}`; prev = y; continue; }
    const dy = y - prev;
    if (dy === 0) { run++; continue; }
    if (run) { d += `h${run}`; run = 0; }
    d += `l1,${dy}`;
    prev = y;
  }
  if (run) d += `h${run}`;
  return d;
}

/** Which sexes get a line: only those with at least minShare of all babies (tooltip/table carry the rest). */
export function drawnSexes({ F, M }, minShare = 0.01) {
  const tot = { F: sum(F), M: sum(M) };
  const all = tot.F + tot.M;
  const sexes = ['F', 'M'].filter((s) => (s === 'F' ? F : M) && tot[s] > 0 && tot[s] >= all * minShare);
  if (!sexes.length && all > 0) sexes.push(tot.F >= tot.M ? 'F' : 'M');
  return { sexes, tot };
}

/**
 * series: { first: 1880, F: number[]|Int32Array|null, M: ...|null }  (arrays indexed from `first`, same length)
 * opts: { name: 'Olivia', summary: 'plain-language sentence', minShare: 0.01, legend: true, height: CSS length }
 *   legend:false when the page renders an HTML .legend instead (use drawnSexes to know which sexes are drawn).
 */
export function nameChart({ first, F, M }, opts = {}) {
  const name = opts.name || 'This name';
  const n = Math.max(F ? F.length : 0, M ? M.length : 0, 1);
  const { sexes, tot } = drawnSexes({ F, M }, opts.minShare ?? 0.01);
  const data = { F, M };
  const last = first + n - 1;
  const span = Math.max(n - 1, 1);
  const solo = sexes.length === 1;

  let max = 0;
  for (const s of sexes) for (const v of data[s]) if (v > max) max = v;
  const compact = max >= 10000;
  const { top, ticks } = niceTicks(max, 4);
  const X = (i) => r2((i / span) * 100);                // % of width
  const Y = (v) => r2(T + (1 - v / top) * (B - T));     // % of height
  const pxToPct = (px) => (px / NOMINAL_H) * 100;
  const xstep = span > 100 ? 20 : span > 40 ? 10 : span > 15 ? 5 : span > 6 ? 2 : 1;

  const out = [];
  const summary = opts.summary || `${name}: babies per year from ${first} to ${last}.`;
  const height = opts.height || 'clamp(240px,40vw,360px)';
  const keys = sexes.map((s) => `${CLS[s]}:${solo ? COLORS.ink : LINE[CLS[s]]}`).join(' ');
  out.push(`<svg class="chart-svg" width="100%" style="height:${height};display:block;overflow:visible" role="img" aria-labelledby="ct cd" font-size="12" font-family="Inter,system-ui,sans-serif" data-first="${first}" data-n="${n}" data-t="${T}" data-b="${B}" data-top="${top}" data-keys="${keys}">`);
  // Narrow charts drop every other x label so years never collide (self-contained, no page CSS needed).
  if (xstep && span > 15) out.push('<style>@media (max-width:640px){.chart-svg .x2{display:none}}</style>');
  out.push(`<title id="ct">Babies named ${escText(name)} per year, ${first} to ${last}</title><desc id="cd">${escText(summary)}</desc>`);

  // Count layer: everything that belongs to the "babies" view (the rank view hides it).
  out.push('<g class="cnt">');
  // Gridlines (recessive dashed hairlines, like the dashed row rules of the cards)
  out.push(`<g class="grid" style="stroke:${V.grid}" stroke-width="1.5" stroke-dasharray="4 5">`);
  for (const v of ticks) if (v) out.push(`<line x2="100%" y1="${Y(v)}%" y2="${Y(v)}%"/>`);
  out.push('</g>');

  // Lines and area (nested, stretched; y flipped so values go up)
  out.push(`<svg y="${T}%" width="100%" height="${B - T}%" style="width:100%;height:${B - T}%;overflow:visible" viewBox="0 0 ${span} ${YRES}" preserveAspectRatio="none" overflow="visible"><g transform="matrix(1 0 0 -1 0 ${YRES})">`);
  const scale = YRES / top;
  for (const s of sexes) {
    const d = linePath(data[s], scale);
    const c = CLS[s];
    if (solo) out.push(`<path class="area ${c}" d="${d}V0H0Z" style="${TINT[c]};stroke:none;opacity:1"/>`);
    out.push(`<path class="line ${c}" d="${d}" style="fill:none;stroke:${solo ? COLORS.ink : LINE[c]};stroke-width:${solo ? 3.5 : 3}px;stroke-linejoin:round;stroke-linecap:round" vector-effect="non-scaling-stroke"/>`);
  }
  out.push('</g></svg>');

  // Y tick labels sit just above their gridline at the left edge. The halo keeps them legible over a line.
  out.push(`<g class="axis" font-weight="600" style="${HALO};fill:${V.axis}">`);
  for (const v of ticks) if (v) out.push(`<text y="${Y(v)}%" dy="-5">${tickLabel(v, compact)}</text>`);
  out.push('</g>');
  out.push('</g>');

  // Baseline (ink, as in the mockup) and x labels: shared by both views.
  out.push(`<line class="base" x2="100%" y1="${B}%" y2="${B}%" stroke="${COLORS.ink}" stroke-width="3"/>`);
  out.push(`<g class="xaxis" font-weight="600" style="fill:${V.axis};font-size:12px">`);
  for (let y = Math.ceil(first / xstep) * xstep; y <= last; y += xstep) {
    const p = X(y - first);
    const anchor = p < 4 ? 'start' : p > 96 ? 'end' : 'middle';
    const odd = ((y - Math.ceil(first / xstep) * xstep) / xstep) % 2 === 1;
    out.push(`<text${odd ? ' class="x2"' : ''} x="${p}%" y="100%" dy="-2" text-anchor="${anchor}">${y}</text>`);
  }
  out.push('</g>');

  out.push('<g class="cnt">');
  // Peak on the dominant drawn series
  let peak = null;
  if (sexes.length && max > 0) {
    const dom = sexes.length === 2 ? (tot.F >= tot.M ? 'F' : 'M') : sexes[0];
    const arr = data[dom];
    let pi = 0;
    for (let i = 1; i < arr.length; i++) if (arr[i] > arr[pi]) pi = i;
    peak = { dom, pi, x: X(pi), y: Y(arr[pi]) };
  }

  // Direct end labels for two lines (ink text; the line colour is beside it). Inside the plot.
  if (sexes.length === 2) {
    const k = Math.max(2, Math.ceil(n * 0.08));
    const ends = sexes.map((s) => {
      let hi = 0;
      for (let i = Math.max(0, n - k); i < n; i++) hi = Math.max(hi, data[s][i] || 0);
      return { s, y: Y(hi) - pxToPct(8) };
    });
    ends.sort((a, b) => a.y - b.y);
    const need = pxToPct(16) - (ends[1].y - ends[0].y);
    if (need > 0) { ends[0].y -= need / 2; ends[1].y += need / 2; }
    for (const e of ends) {
      if (peak && peak.x > 80 && e.y > peak.y - pxToPct(34) && e.y < peak.y + pxToPct(22)) e.y = peak.y + pxToPct(34);
      e.y = Math.max(Math.min(e.y, B - pxToPct(4)), pxToPct(12));
    }
    out.push(`<g class="lbl" font-weight="700" text-anchor="end" style="${HALO};fill:${COLORS.ink};font-size:13px">`);
    for (const e of ends) out.push(`<text x="100%" y="${r2(e.y)}%">${LABEL[e.s]}</text>`);
    out.push('</g>');
    if (opts.legend !== false) {
      out.push(`<g class="legend" fill="${COLORS.ink}" font-weight="600"><path d="M44 8h16" stroke="${LINE.girls}" stroke-width="3"/><text x="64" y="12">${LABEL.F}</text><path d="M108 8h16" stroke="${LINE.boys}" stroke-width="3"/><text x="128" y="12">${LABEL.M}</text></g>`);
    }
  }

  if (peak) {
    const { dom, pi, x, y } = peak;
    const v = data[dom][pi];
    const label = `Peak ${first + pi}: ${fmt(v)} ${LABEL[dom].toLowerCase()}`;
    const anchor = x < 15 ? 'start' : x > 85 ? 'end' : 'middle';
    const dx = anchor === 'start' ? -4 : anchor === 'end' ? 4 : 0;
    out.push(`<g class="peak"><circle class="dot" cx="${x}%" cy="${y}%" r="7" style="fill:${COLORS.peak};stroke:${COLORS.ink};stroke-width:3px"/><text class="peak-label" x="${x}%" y="${y}%" dx="${dx}" dy="-15" text-anchor="${anchor}" font-weight="700" style="${HALO};fill:${COLORS.ink};font-size:14px">${escText(label)}</text></g>`);
  }
  out.push('</g>');

  out.push('</svg>');
  return out.join('');
}
