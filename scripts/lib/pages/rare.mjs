// /rare/: names given to fewer than 20 babies in the latest year.
const HEAD = '<link rel="stylesheet" href="/assets/p-rising.css">';
const SHOW = 12; // rows shown before "Show all"

const SUN = '<svg class="lc-ic" aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="#F39A2B" stroke="#1E1E1E" stroke-width="2.5"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M18 1v4M18 31v4M1 18h4M31 18h4"/></g><circle cx="14.5" cy="16.5" r="1.6" fill="#1E1E1E"/><circle cx="21.5" cy="16.5" r="1.6" fill="#1E1E1E"/><path d="M15 22q3 2 6 0" stroke="#1E1E1E" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const MOON = '<svg class="lc-ic" aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><path d="M24 4a14 14 0 1 0 8 26A11 11 0 1 1 24 4z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="2.5" stroke-linejoin="round"/><circle cx="21" cy="17" r="1.6" fill="#1E1E1E"/><path d="M20 23q3 2 6 0" stroke="#D8482F" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const SPARK = (cls) => `<svg class="pr-spark ${cls}" aria-hidden="true" viewBox="0 0 34 34"><path d="M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z"/></svg>`;

export function render(model, h) {
  const L = model.latestYear, li = L - model.firstYear;
  const SEXW = { F: 'girls', M: 'boys' };
  const lists = {};
  for (const sex of ['F', 'M']) {
    const old = [], fresh = [];
    let rareAll = 0;
    for (const rec of model.names.values()) {
      const arr = rec[sex];
      if (!arr) continue;
      const c = arr[li];
      const other = (sex === 'F' ? rec.M : rec.F)?.[li] || 0;
      if (!c || c + other >= 20) continue; // rare overall, not just for this sex
      rareAll++;
      let yrs = 0, firstSex = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i]) { yrs++; if (!firstSex) firstSex = model.firstYear + i; }
      if (yrs >= 40) old.push({ slug: rec.slug, c, yrs, firstSex });
      if (rec.first === L) fresh.push({ slug: rec.slug, c });
    }
    old.sort((a, b) => b.yrs - a.yrs || a.c - b.c || a.slug.localeCompare(b.slug));
    fresh.sort((a, b) => b.c - a.c || a.slug.localeCompare(b.slug));
    lists[sex] = { old: old.slice(0, 150), oldN: old.length, fresh: fresh.slice(0, 150), freshN: fresh.length, rareAll };
  }

  const nm = (s) => model.names.get(s)?.name || s;
  const href = (s) => h.esc(h.nameHref(model, s));
  const BAR = { F: '#F7BFD6', M: '#F39A2B' };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const rows = (items) => items.length <= SHOW + 2
    ? items.join('')
    : `${items.slice(0, SHOW).join('')}<details class="lc-more"><summary class="pill">Show all ${items.length}</summary>${items.slice(SHOW).join('')}</details>`;
  const card = (title, sex, head, body, note) => `<div class="card lc"><h3 class="lc-h">${sex === 'F' ? MOON : SUN}${title}</h3>${note ? `<p class="small lc-note">${note}</p>` : ''}${head}<div class="lc-rows">${body}</div></div>`;

  // Rare but long-used: three number columns with a column header row.
  const oldCard = (s) => {
    const x = lists[s];
    const head = `<div class="lc-cols" aria-hidden="true"><span class="rk"></span><span class="lc-nm">Name</span><span class="lc-c">Babies ${L}</span><span class="lc-c">Years</span><span class="lc-c">Since</span></div>`;
    const items = x.old.map((r, i) => `<a class="row" href="${href(r.slug)}" aria-label="${h.esc(nm(r.slug))}: ${r.c} babies in ${L}, recorded in ${r.yrs} years, since ${r.firstSex}"><span class="rk">${i + 1}</span><span class="lc-nm"><span class="ser name">${h.esc(nm(r.slug))}</span></span><span class="lc-c">${r.c}</span><span class="lc-c">${r.yrs}</span><span class="lc-c">${r.firstSex}</span></a>`);
    return card(cap(SEXW[s]), s, head, items.length ? rows(items) : '<p class="small">None.</p>',
      `${h.fmt(x.oldN)} names fit; showing the ${Math.min(150, x.oldN)} recorded in the most years.`);
  };
  const freshCard = (s) => {
    const x = lists[s];
    const max = Math.max(1, ...x.fresh.map((r) => r.c));
    const items = x.fresh.map((r, i) => `<a class="row" href="${href(r.slug)}"><span class="rk">${i + 1}</span><span class="lc-nm"><span class="ser name">${h.esc(nm(r.slug))}</span></span><span class="bar hidew lc-bar" aria-hidden="true"><span style="width:${Math.max(3, Math.round(r.c / max * 100))}%;background:${BAR[s]}"></span></span><span class="lc-v">${r.c} <span class="lc-u">babies</span></span></a>`);
    return card(`New in ${L}: ${SEXW[s]}`, s, '', items.length ? rows(items) : '<p class="small">None.</p>',
      `${h.fmt(x.freshN)} names were recorded for the first time in ${L}; showing up to 150, most babies first.`);
  };

  const body = `<section class="sec pr-hero">
${SPARK('pr-sp1')}${SPARK('pr-sp2')}
<div class="eyebrow">Rare names · ${L}</div>
<h1 class="ser h1">Fewer than <span class="pr-y">20</span> babies.</h1>
<p class="lede">Rare baby names: in ${L}, ${h.fmt(lists.F.rareAll)} girls' names and ${h.fmt(lists.M.rareAll)} boys' names (as recorded by SSA) were each given to fewer than 20 babies in all. Rare, but real: every one is in the data from Social Security card applications.</p>
<div class="card pr-facts"><p>Names given to fewer than 5 babies in a year are not included by SSA, so the rarest names of all never appear in the data. Every name here was given to at least 5 babies.</p></div>
</section>
<section class="sec" id="long-used">
<h2 class="ser h2">Rare but long-used</h2>
<p class="lede pr-sub">Given to 5 to 19 babies in ${L}, and recorded in at least 40 different years. Old names that never got common.</p>
<div class="g2 pr-pair">${oldCard('F')}${oldCard('M')}</div>
</section>
<section class="sec" id="new">
<h2 class="ser h2">Brand new this year</h2>
<p class="lede pr-sub">Names that appear in the data for the first time in ${L}: ${h.fmt(lists.F.freshN)} girls', ${h.fmt(lists.M.freshN)} boys'.</p>
<div class="g2 pr-pair">${freshCard('F')}${freshCard('M')}</div>
<p class="small pr-foot">Spelling variants are counted separately, so a rare spelling may belong to a common name. Hyphens and spaces are removed by SSA.</p>
</section>`;
  return [{
    path: 'rare/index.html', url: '/rare/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({
      title: `Rare baby names (${L}): fewer than 20 babies | NameSince`,
      description: `Unique baby names given to fewer than 20 babies in ${L}: long-used rare names and names brand new this year, from SSA data.`,
      head: HEAD, canonical: '/rare/', body,
    }),
  }];
}
