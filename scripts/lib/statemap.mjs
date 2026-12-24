// "Every state, its favorite name": tile cartogram of the 50 states + DC, each tile showing that
// state's #1 name in the latest state year. Shared by the home page and /state/.
// API: stateMapSection(model, h, { title, id }) -> '<section>...</section>' ('' when model.states is null).
// Needs <link rel="stylesheet" href="/assets/p-statemap.css"> on the page. No JavaScript: the Girls/Boys
// switch is a pair of radio inputs, CSS shows one name per tile.

// [code, col, row] on a 12 x 8 grid (geographic-ish layout, every name fits a square).
const TILES = [
  ['AK', 0, 0], ['ME', 11, 0], ['VT', 10, 1], ['NH', 11, 1], ['WA', 1, 2], ['MT', 2, 2], ['ND', 3, 2], ['MN', 4, 2],
  ['WI', 5, 2], ['MI', 7, 2], ['NY', 9, 2], ['MA', 10, 2], ['RI', 11, 2], ['OR', 1, 3], ['ID', 2, 3], ['WY', 3, 3],
  ['SD', 4, 3], ['IA', 5, 3], ['IL', 6, 3], ['IN', 7, 3], ['OH', 8, 3], ['PA', 9, 3], ['NJ', 10, 3], ['CT', 11, 3],
  ['CA', 1, 4], ['NV', 2, 4], ['UT', 3, 4], ['CO', 4, 4], ['NE', 5, 4], ['MO', 6, 4], ['KY', 7, 4], ['WV', 8, 4],
  ['VA', 9, 4], ['MD', 10, 4], ['DE', 11, 4], ['AZ', 2, 5], ['NM', 3, 5], ['KS', 4, 5], ['AR', 5, 5], ['TN', 6, 5],
  ['NC', 7, 5], ['SC', 8, 5], ['DC', 10, 5], ['OK', 4, 6], ['LA', 5, 6], ['MS', 6, 6], ['AL', 7, 6], ['GA', 8, 6],
  ['HI', 0, 7], ['TX', 4, 7], ['FL', 8, 7],
];

function fsClass(name) {
  const n = name.length;
  return n <= 6 ? '' : n <= 8 ? ' l8' : ' l9';
}

/** Most common #1 name across states: [displayName, stateCount]. */
function consensus(model, picks) {
  const cnt = new Map();
  for (const s of picks) if (s) cnt.set(s, (cnt.get(s) || 0) + 1);
  let best = null;
  for (const [s, n] of cnt) if (!best || n > best[1]) best = [s, n];
  if (!best) return null;
  return [model.names.get(best[0])?.name || best[0], best[1], best[0]];
}

export function stateMapSection(model, h, { title = 'Every state, its favorite name', id = 'smap' } = {}) {
  if (!model || !model.states || !model.states.size) return '';
  const SY = model.stateYears ? model.stateYears[model.stateYears.length - 1] : model.latestYear;
  const nm = (slug) => model.names.get(slug)?.name || (slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : '');

  const pos = new Map(TILES.map(([c, col, row], i) => [c, { col, row, i }]));
  const recs = [...model.states.values()].filter((r) => pos.has(r.code));
  recs.sort((a, b) => a.name.localeCompare(b.name));
  if (!recs.length) return '';

  const picksF = [], picksM = [];
  const tiles = recs.map((rec) => {
    const p = pos.get(rec.code);
    const f = rec.latestTop?.F?.[0]?.[0] || '';
    const m = rec.latestTop?.M?.[0]?.[0] || '';
    picksF.push(f); picksM.push(m);
    const fN = nm(f), mN = nm(m);
    const v = p.i % 3, tilt = (((p.i * 7) % 5) - 2) * 0.6;
    return `<a class="sm-t v${v}${p.i % 2 ? ' s2' : ''}" href="/state/${h.esc(rec.slug)}/" title="${h.esc(rec.name)}" style="--c:${p.col + 1};--r:${p.row + 1};--rot:${tilt.toFixed(1)}deg">` +
      `<span class="sm-ab" aria-hidden="true">${h.esc(rec.code)}</span>` +
      `<span class="sm-n sm-f${fsClass(fN)}"><span class="sm-sr">${h.esc(rec.name)}, top girl name: </span>${h.esc(fN || 'none')}</span>` +
      `<span class="sm-n sm-m${fsClass(mN)}"><span class="sm-sr">${h.esc(rec.name)}, top boy name: </span>${h.esc(mN || 'none')}</span></a>`;
  }).join('');

  const cf = consensus(model, picksF), cm = consensus(model, picksM);
  const agree = (c, cls) => c ? `<div class="sm-agree-in ${cls}"><div class="sm-k">Most states agree on</div>` +
    `<div class="ser sm-agree-n">${h.nameLink(model, c[2], c[0])}</div>` +
    `<div class="small">#1 in ${c[1]} ${c[1] === 1 ? 'state' : 'states'}, ${SY}</div></div>` : '';

  const n = recs.length;
  return `<section class="sec sm-sec" aria-labelledby="${id}-h">
<div class="card smap">
<input type="radio" class="sm-r sm-rf" name="${id}-sex" id="${id}-f" checked>
<input type="radio" class="sm-r sm-rm" name="${id}-sex" id="${id}-m">
<div class="sm-head">
<div class="sm-head-t">
<div class="sm-k">The United States of names</div>
<h2 class="ser sm-h" id="${id}-h">${h.esc(title)}</h2>
<p class="body sm-lede">Each square is a state. Instead of its name, it says the name most babies got there in ${SY}. Tap one to open that state.</p>
</div>
<div class="sm-ctl">
<div class="seg sm-seg" role="group" aria-label="Show names for"><label for="${id}-f" class="sm-lf">Girls</label><label for="${id}-m" class="sm-lm">Boys</label></div>
<a href="/state/" class="pill">All ${n} →</a>
</div>
</div>
<p class="small sm-sub">#1 name of ${SY}, girls and boys as recorded by SSA.</p>
<div class="sm-wrap"><div class="sm-grid">${tiles}<div class="sm-agree">${agree(cf, 'sm-f')}${agree(cm, 'sm-m')}</div></div></div>
<p class="small sm-note">From SSA state files: babies born in each state in ${SY}, from Social Security card applications. Names given to fewer than 5 babies in a state in a year are not included by SSA.</p>
</div>
</section>`;
}
