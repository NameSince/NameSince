// /rising/: climbers, drops, gains and losses in babies, new top-1000 entries, comeback names.
const cnt = (rec, sex, i) => (rec && rec[sex] ? rec[sex][i] || 0 : 0);

function rankMap(model, sex, i, limit = 1000) {
  const m = new Map();
  if (i < 0) return m;
  const list = model.ranked[sex][i];
  for (let k = 0; k < Math.min(limit, list.length); k++) m.set(list[k], k + 1);
  return m;
}

const HEAD = '<link rel="stylesheet" href="/assets/p-rising.css">';
const SHOW = 10; // rows shown before "Show all"

const SUN = '<svg class="lc-ic" aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="#F39A2B" stroke="#1E1E1E" stroke-width="2.5"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M18 1v4M18 31v4M1 18h4M31 18h4"/></g><circle cx="14.5" cy="16.5" r="1.6" fill="#1E1E1E"/><circle cx="21.5" cy="16.5" r="1.6" fill="#1E1E1E"/><path d="M15 22q3 2 6 0" stroke="#1E1E1E" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const MOON = '<svg class="lc-ic" aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><path d="M24 4a14 14 0 1 0 8 26A11 11 0 1 1 24 4z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="2.5" stroke-linejoin="round"/><circle cx="21" cy="17" r="1.6" fill="#1E1E1E"/><path d="M20 23q3 2 6 0" stroke="#D8482F" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const SPARK = (cls) => `<svg class="pr-spark ${cls}" aria-hidden="true" viewBox="0 0 34 34"><path d="M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z"/></svg>`;
const MINUS = '&minus;';

export function render(model, h) {
  const L = model.latestYear, P = L - 1;
  const li = L - model.firstYear, pi = li - 1;
  const SEXW = { F: 'girls', M: 'boys' };
  const data = {};

  for (const sex of ['F', 'M']) {
    const rL = rankMap(model, sex, li), rP = rankMap(model, sex, pi);
    const both = [];
    for (const [slug, r] of rL) if (rP.has(slug)) both.push({ slug, r, p: rP.get(slug), d: rP.get(slug) - r });
    const climbers = both.filter((x) => x.d > 0).sort((a, b) => b.d - a.d || a.r - b.r).slice(0, 25);
    const drops = both.filter((x) => x.d < 0).sort((a, b) => a.d - b.d || a.r - b.r).slice(0, 25);

    // Count change among all names recorded in either year for this sex.
    const deltas = [];
    for (const rec of model.names.values()) {
      if (!rec[sex]) continue;
      const a = cnt(rec, sex, li), b = cnt(rec, sex, pi);
      if (a || b) deltas.push({ slug: rec.slug, a, b, d: a - b });
    }
    const gainers = deltas.filter((x) => x.d > 0).sort((x, y) => y.d - x.d).slice(0, 25);
    const losers = deltas.filter((x) => x.d < 0).sort((x, y) => x.d - y.d).slice(0, 25);

    const entries = [];
    for (const [slug, r] of rL) if (!rP.has(slug)) entries.push({ slug, r });
    entries.sort((a, b) => a.r - b.r);

    // Comebacks: top 300 a century ago, missing from top 1000 for 30+ straight years since, back in top 1000 and better than 10 years ago.
    const comebacks = [];
    const ci = li - 100;
    if (ci >= 0) {
      const maps = [];
      for (let i = ci; i <= li; i++) maps[i - ci] = rankMap(model, sex, i);
      const r10 = maps[90];
      for (const [slug, old] of rankMap(model, sex, ci, 300)) {
        const now = rL.get(slug);
        if (!now) continue;
        const then10 = r10.get(slug);
        if (then10 && then10 <= now) continue;
        let run = 0, best = 0, lowFrom = 0, lowTo = 0, start = 0;
        for (let k = 1; k < 100; k++) {
          if (!maps[k].has(slug)) { if (!run) start = ci + k + model.firstYear; run++; if (run > best) { best = run; lowFrom = start; lowTo = ci + k + model.firstYear; } }
          else run = 0;
        }
        if (best >= 30) comebacks.push({ slug, old, now, then10, lowFrom, lowTo });
      }
      comebacks.sort((a, b) => a.now - b.now);
    }
    data[sex] = { climbers, drops, gainers, losers, entries, comebacks };
  }

  const nm = (s) => model.names.get(s)?.name || s;
  const href = (s) => h.esc(h.nameHref(model, s));
  const BAR = { F: '#F7BFD6', M: '#F39A2B' };

  // One list row, as list_card() in the mockup: rank, name (+ optional sub line), optional bar, value.
  const row = (i, slug, value, sub, pct, sex) => `<a class="row" href="${href(slug)}"><span class="rk">${i}</span><span class="lc-nm"><span class="ser name">${h.esc(nm(slug))}</span>${sub ? `<span class="lc-sub">${sub}</span>` : ''}</span>${
    pct == null ? '' : `<span class="bar hidew lc-bar" aria-hidden="true"><span style="width:${Math.max(3, Math.round(pct))}%;background:${BAR[sex]}"></span></span>`}<span class="lc-v">${value}</span></a>`;
  const rows = (items) => items.length <= SHOW + 2
    ? items.join('')
    : `${items.slice(0, SHOW).join('')}<details class="lc-more"><summary class="pill">Show all ${items.length}</summary>${items.slice(SHOW).join('')}</details>`;
  const card = (title, sex, body, note, cls = '') => `<div class="card lc${cls}"><h3 class="lc-h">${sex === 'F' ? MOON : SUN}${title}</h3>${note ? `<p class="small lc-note">${note}</p>` : ''}<div class="lc-rows">${body}</div></div>`;
  const pair = (id, h2, sub, fn, cls = '') => `<section class="sec"${id ? ` id="${id}"` : ''}>
<h2 class="ser h2">${h2}</h2>${sub ? `<p class="lede pr-sub">${sub}</p>` : ''}
<div class="g2 pr-pair">${['F', 'M'].map((s) => fn(s, cls)).join('')}</div>
</section>`;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const rankCard = (key, up) => (s, cls) => {
    const list = data[s][key];
    const max = Math.max(1, ...list.map((x) => Math.abs(x.d)));
    const items = list.map((x, i) => row(i + 1, x.slug, `${up ? '+' : MINUS}${Math.abs(x.d)}`, `#${x.p} in ${P}, #${x.r} in ${L}`, Math.abs(x.d) / max * 100, s));
    return card(cap(SEXW[s]), s, items.length ? rows(items) : '<p class="small">None this year.</p>', null, cls);
  };
  const countCard = (key, up) => (s, cls) => {
    const list = data[s][key];
    const max = Math.max(1, ...list.map((x) => Math.abs(x.d)));
    const items = list.map((x, i) => row(i + 1, x.slug, `${up ? '+' : MINUS}${h.fmt(Math.abs(x.d))}`, `${h.fmt(x.b)} in ${P}, ${h.fmt(x.a)} in ${L}`, Math.abs(x.d) / max * 100, s));
    return card(cap(SEXW[s]), s, items.length ? rows(items) : '<p class="small">None this year.</p>', null, cls);
  };

  const topClimbF = data.F.climbers[0], topClimbM = data.M.climbers[0];
  const facts = [];
  if (topClimbF) facts.push(`${h.esc(nm(topClimbF.slug))} climbed ${topClimbF.d} places among girls' names, from #${topClimbF.p} in ${P} to #${topClimbF.r} in ${L}.`);
  if (topClimbM) facts.push(`${h.esc(nm(topClimbM.slug))} climbed ${topClimbM.d} places among boys' names, from #${topClimbM.p} to #${topClimbM.r}.`);
  facts.push(`${data.F.entries.length} girls' names and ${data.M.entries.length} boys' names entered the top 1,000 in ${L}.`);

  const more = (items, n, wrap) => items.length <= n + 2 ? wrap(items.join(''))
    : `${wrap(items.slice(0, n).join(''))}<details class="lc-more"><summary class="pill">Show all ${items.length}</summary>${wrap(items.slice(n).join(''))}</details>`;
  const comebackRows = (s) => data[s].comebacks.map((x) => `<a class="row pr-cb" href="${href(x.slug)}"><span class="ser name">${h.esc(nm(x.slug))}</span><span class="small pr-cb-path">#${x.old} in ${L - 100} <span aria-hidden="true">&rarr;</span> out of the top 1,000 ${x.lowFrom} to ${x.lowTo} <span aria-hidden="true">&rarr;</span> ${x.then10 ? `#${x.then10}` : 'unranked'} in ${L - 10} <span aria-hidden="true">&rarr;</span> <strong>#${x.now} in ${L}</strong></span></a>`);
  const comebackGroup = (s) => `<div class="pr-grp"><h3 class="pr-grp-h">${s === 'F' ? MOON : SUN}${cap(SEXW[s])}</h3>${data[s].comebacks.length ? more(comebackRows(s), 10, (r) => `<div class="pr-cbrows">${r}</div>`) : '<p class="small">None this year.</p>'}</div>`;

  const pills = (s) => data[s].entries.length
    ? more(data[s].entries.map((x) => `<li><a class="pill" href="${href(x.slug)}">${h.esc(nm(x.slug))} <span class="pr-pill-rk">#${x.r}</span></a></li>`), 16, (r) => `<ol class="pr-pills">${r}</ol>`)
    : '<p class="small">None.</p>';

  const body = `<section class="sec pr-hero">
${SPARK('pr-sp1')}${SPARK('pr-sp2')}
<div class="eyebrow">Rising and falling · ${P} to ${L}</div>
<h1 class="ser h1">Up like a <span class="pr-y">sun</span>,<br>down like a <span class="pr-p">moon</span>.</h1>
<p class="lede">Rising and falling baby names, ${L}: which names climbed and which fell between ${P} and ${L}, which names are new to the top 1,000, and old favorites coming back after decades away.</p>
<div class="card pr-facts">${facts.map((f) => `<p>${f}</p>`).join('')}</div>
</section>
${pair('climbers', 'Biggest rank jumps', `Among names in the top 1,000 in both ${P} and ${L}.`, rankCard('climbers', true))}
${pair('drops', 'Biggest rank drops', `Among names in the top 1,000 in both ${P} and ${L}.`, rankCard('drops', false), ' lc-pink')}
${pair('gains', 'Biggest gains in babies', `More babies in ${L} than in ${P}, among every name recorded either year.`, countCard('gainers', true))}
${pair('losses', 'Biggest losses in babies', 'Even #1 names shrink: fewer babies, more names.', countCard('losers', false), ' lc-pink')}
<section class="sec" id="comebacks">
<h2 class="ser h2">Comeback names</h2>
<p class="lede pr-sub">Names in the top 300 in ${L - 100}, then out of the top 1,000 for at least 30 years in a row, now back in the top 1,000 and ranked higher than in ${L - 10}.</p>
<div class="card pr-cbcard">${comebackGroup('F')}${comebackGroup('M')}</div>
</section>
<section class="sec" id="new">
<div class="card pr-new">
<h2 class="pr-new-h">New to the top 1,000 · ${data.F.entries.length} girls' names, ${data.M.entries.length} boys' names</h2>
<p class="small">Names in the top 1,000 in ${L} that were not in ${P}, by ${L} rank.</p>
<div class="g2 pr-new-g"><div><h3 class="pr-grp-h">${MOON}Girls</h3>${pills('F')}</div><div><h3 class="pr-grp-h">${SUN}Boys</h3>${pills('M')}</div></div>
</div>
<p class="small pr-foot">Ranks are by number of babies of that sex, as recorded by SSA. Spelling variants are counted separately.</p>
</section>`;
  return [{
    path: 'rising/index.html', url: '/rising/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({
      title: `Rising and falling baby names in ${L} | NameSince`,
      description: `The fastest-rising and falling baby names from ${P} to ${L}, new names in the top 1,000 and comeback names from a century ago.`,
      head: HEAD, canonical: '/rising/', body,
    }),
  }];
}
