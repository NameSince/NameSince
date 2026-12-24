// Year pages: /year/ index and /year/<YYYY>/ for every data year (redesign v2, mockups Years / Year).
// Art helpers (sun, moon, hero, listCard) are exported for turning.mjs.
const cnt = (rec, sex, i) => (rec && rec[sex] ? rec[sex][i] || 0 : 0);

export const PCSS = '<link rel="stylesheet" href="/assets/p-year.css">';
export const GIRL = '#F7BFD6';
export const BOY = '#F39A2B';

export function sun(size = 36) {
  return `<svg class="yr-art" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="#F39A2B" stroke="#1E1E1E" stroke-width="2.5"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M18 1v4M18 31v4M1 18h4M31 18h4"/></g><circle cx="14.5" cy="16.5" r="1.6" fill="#1E1E1E"/><circle cx="21.5" cy="16.5" r="1.6" fill="#1E1E1E"/><path d="M15 22q3 2 6 0" stroke="#1E1E1E" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
}
export function moon(size = 36) {
  return `<svg class="yr-art" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 36 36"><path d="M24 4a14 14 0 1 0 8 26A11 11 0 1 1 24 4z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="2.5" stroke-linejoin="round"/><circle cx="21" cy="17" r="1.6" fill="#1E1E1E"/><path d="M20 23q3 2 6 0" stroke="#D8482F" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
}
// Page sparkles come from layout() (foundation); these stay available if a page wants extra ones.
const SPARK = (cls, s) => `<svg class="yr-spark ${cls}" aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 34 34" fill="#F7BFD6"><path d="M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z"/></svg>`;
export const sparks = () => SPARK('sp1', 34) + SPARK('sp2', 26) + SPARK('sp3', 22);

export function hero(eyebrow, h1, lede, extra = '') {
  return `<section class="sec yr-hero">
<div class="eyebrow">${eyebrow}</div>
<h1 class="ser h1">${h1}</h1>
<p class="lede">${lede}</p>
${extra}
</section>`;
}

/** rows: [{ rank, href, name, value, pct|null, color }] */
export function listCard(title, icon, rows, opts = {}) {
  const items = rows.map((r) => `<a class="row" href="${r.href}"><span class="rk">${r.rank}</span><span class="ser name yr-nm">${r.name}</span>${
    r.pct == null ? '' : `<span class="bar hidew yr-bar"><span style="width:${r.pct}%;background:${r.color}"></span></span>`
  }<span class="yr-v">${r.value}</span></a>`).join('');
  return `<div class="card yr-list"${opts.id ? ` id="${opts.id}"` : ''}><h3 class="yr-lt">${icon}<span>${title}</span></h3>${
    opts.note ? `<p class="small yr-ln">${opts.note}</p>` : ''}<div class="yr-rows">${items}</div></div>`;
}

const ORD = (n) => {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/** Consecutive years ending at index i that `slug` was #1 for `sex`. */
function streak(model, sex, i) {
  const s = model.ranked[sex][i][0];
  let k = 0;
  while (i - k >= 0 && model.ranked[sex][i - k][0] === s) k++;
  return k;
}
function everBefore(model, sex, i) {
  const s = model.ranked[sex][i][0];
  for (let j = 0; j < i; j++) if (model.ranked[sex][j][0] === s) return true;
  return false;
}

function leadLine(model, h, sex, i) {
  const nm = h.esc(model.names.get(model.ranked[sex][i][0])?.name || model.ranked[sex][i][0]);
  const who = sex === 'F' ? 'girls' : 'boys';
  const k = streak(model, sex, i);
  if (k > 1) return `${nm} led ${who} for the ${ORD(k)} year in a row`;
  if (i > 0 && everBefore(model, sex, i)) return `${nm} was back at #1 for ${who}`;
  if (i === 0) return `${nm} led ${who}`;
  return `${nm} reached #1 for ${who} for the first time`;
}

function topRows(model, h, sex, i, from, to) {
  const list = model.ranked[sex][i];
  const max = cnt(model.names.get(list[0]), sex, i) || 1;
  const color = sex === 'F' ? GIRL : BOY;
  return list.slice(from, to).map((slug, k) => {
    const rec = model.names.get(slug);
    const c = cnt(rec, sex, i);
    return { rank: from + k + 1, href: h.esc(h.nameHref(model, slug)), name: h.esc(rec?.name || slug), value: h.fmt(c), pct: Math.max(2, Math.round((c / max) * 100)), color };
  });
}

function moreList(model, h, sex, i, title) {
  const list = model.ranked[sex][i].slice(10, 100);
  if (!list.length) return '';
  const items = list.map((slug, k) => {
    const rec = model.names.get(slug);
    return `<li><span class="rk">${k + 11}</span><a href="${h.esc(h.nameHref(model, slug))}">${h.esc(rec?.name || slug)}</a><span class="yr-v">${h.fmt(cnt(rec, sex, i))}</span></li>`;
  }).join('');
  return `<div class="card yr-more"><h3 class="yr-lt">${sex === 'F' ? moon(30) : sun(30)}<span>${title}</span></h3><ol class="yr-cols">${items}</ol></div>`;
}

/** The name given to the most babies of `sex` over the years [a, b] (indexes). */
function decadeLeader(model, sex, a, b) {
  const cand = new Set();
  for (let i = a; i <= b; i++) for (const s of model.ranked[sex][i].slice(0, 25)) cand.add(s);
  let best = null, bc = -1;
  for (const s of cand) {
    const rec = model.names.get(s);
    let t = 0;
    for (let i = a; i <= b; i++) t += cnt(rec, sex, i);
    if (t > bc || (t === bc && s < best)) { best = s; bc = t; }
  }
  return best;
}

/** Name with the most years at #1 for `sex`, and that count. */
function longestLeader(model, sex) {
  const yrs = new Map();
  for (let i = 0; i < model.Y; i++) { const s = model.ranked[sex][i][0]; yrs.set(s, (yrs.get(s) || 0) + 1); }
  const n = Math.max(...yrs.values());
  return [[...yrs].filter(([, k]) => k === n).map(([s]) => s), n];
}

export function render(model, h) {
  const out = [];
  const { firstYear, latestYear, Y } = model;
  const lastmod = model.dataDate;
  const nameOf = (s) => model.names.get(s)?.name || s;

  // Group names by first year once.
  const byFirst = Array.from({ length: Y }, () => []);
  for (const rec of model.names.values()) {
    const i = rec.first - firstYear;
    if (i >= 0 && i < Y) byFirst[i].push(rec);
  }

  for (let i = 0; i < Y; i++) {
    const year = firstYear + i;
    const f = model.totals.F[i], m = model.totals.M[i];
    const topF = model.ranked.F[i][0], topM = model.ranked.M[i][0];
    const nF = model.ranked.F[i].length, nM = model.ranked.M[i].length;

    const pills = [
      year > firstYear ? `<a class="pill" href="/year/${year - 1}/" rel="prev">&larr; ${year - 1}</a>` : '',
      `<span class="pill on" aria-current="page">${year}</span>`,
      year < latestYear ? `<a class="pill" href="/year/${year + 1}/" rel="next">${year + 1} &rarr;</a>` : '',
      `<a class="pill" href="/year/">All years</a>`,
    ].join('');
    let body = hero('Top names &middot; one year', `<span class="yr-big">${year}</span>`,
      `The year&rsquo;s most-given names, from Social Security card applications. ${leadLine(model, h, 'F', i)}; ${leadLine(model, h, 'M', i)}.`,
      `<div class="yr-pills">${pills}</div>`);

    body += `<section class="sec"><h2 class="ser h2">Top 10</h2>
<div class="g2 yr-pair">${listCard(`Girls &middot; ${year}`, moon(), topRows(model, h, 'F', i, 0, 10))}${listCard(`Boys &middot; ${year}`, sun(), topRows(model, h, 'M', i, 0, 10))}</div>
<p class="small yr-foot">Babies born in ${year}, as recorded by SSA. Ranks 11 to 100 are below.</p></section>`;

    const facts = [
      [h.fmt(f), `girls born in ${year} (as recorded by SSA)`, 'var(--tint-pink, #F7BFD6)'],
      [h.fmt(m), `boys born in ${year} (as recorded by SSA)`, 'var(--tint-sun, #F39A2B)'],
      [h.fmt(nF), 'different girls&rsquo; names', 'var(--surface, #FFF7E6)'],
      [h.fmt(nM), 'different boys&rsquo; names', 'var(--tint-yellow, #F6C945)'],
    ];
    body += `<section class="sec"><div class="g4 yr-facts">${facts.map(([a, b, c]) => `<div class="card yr-fact" style="background:${c}"><div class="ser yr-fn">${a}</div><div class="small">${b}</div></div>`).join('')}</div>
<p class="small yr-foot">${h.fmt(f + m)} babies in all with a Social Security card application. Names counted were given to at least 5 babies that year.${
      year < 1937 ? ' Many people born before 1937 never applied for a Social Security card, so counts for early years are low.' : ''}</p></section>`;

    body += `<section class="sec"><div class="card yr-look" id="lookup" data-year="${year}">
<h2 class="ser yr-h3">How many babies got your name in ${year}?</h2>
<form class="year-lookup" autocomplete="off"><label class="sr-only" for="yl-name">First name</label>
<input class="fld" id="yl-name" name="q" type="search" placeholder="Type a name" required autocapitalize="words" spellcheck="false">
<button class="btn" type="submit">Look up</button></form>
<p class="year-lookup-out body" aria-live="polite"></p>
<noscript><p class="small">This box needs JavaScript. You can also search any name from the <a href="/">home page</a>.</p></noscript>
</div></section>`;

    body += `<section class="sec"><h2 class="ser h2">Ranks 11 to 100</h2>
<div class="g2 yr-pair">${moreList(model, h, 'F', i, `Girls &middot; ${year}`)}${moreList(model, h, 'M', i, `Boys &middot; ${year}`)}</div></section>`;

    if (year > firstYear) {
      const fresh = byFirst[i]
        .map((rec) => ({ rec, c: cnt(rec, 'F', i) + cnt(rec, 'M', i) }))
        .sort((a, b) => b.c - a.c || a.rec.slug.localeCompare(b.rec.slug));
      const shown = fresh.slice(0, 30);
      body += `<section class="sec"><div class="card yr-new"><h2 class="ser yr-h3">New names in ${year}</h2>
<p class="body">${h.fmt(fresh.length)} names appear in the data for the first time in ${year}${fresh.length > 30 ? '. The 30 given to the most babies:' : '.'}</p>
${shown.length ? `<ol class="yr-chips">${shown.map(({ rec, c }) => `<li><a class="pill" href="${h.esc(h.nameHref(model, rec.slug))}">${h.esc(rec.name)} <span class="yr-c">${h.fmt(c)}</span></a></li>`).join('')}</ol>` : ''}
<p class="small">&ldquo;New&rdquo; means first recorded with at least 5 babies in a year. A name may have been used before, by fewer than 5 babies a year.</p></div></section>`;
    }

    body += `<section class="sec"><nav class="yr-pills yr-nav" aria-label="Years">${pills.replace(' aria-current="page"', '')}</nav></section>`;

    out.push({
      path: `year/${year}/index.html`, url: `/year/${year}/`, lastmod, sitemap: true,
      html: h.layout({
        title: `Top baby names of ${year}: ${nameOf(topF)} and ${nameOf(topM)} | NameSince`,
        description: `The #1 baby names in ${year} were ${nameOf(topF)} and ${nameOf(topM)}. See the top 100 girls' and boys' names, new names that year and exact counts from SSA data.`,
        head: PCSS, canonical: `/year/${year}/`, body, bodyClass: 'pg-year', scripts: ['/assets/year.js'],
      }),
    });
  }

  // Index: decade cards + the long view.
  const li = latestYear - firstYear;
  const lf = model.ranked.F[li][0], lm = model.ranked.M[li][0];
  let body = hero('Baby names by year',
    `In ${latestYear} the #1 names were <a class="yr-hl g" href="${h.esc(h.nameHref(model, lf))}">${h.esc(nameOf(lf))}</a> and <a class="yr-hl b" href="${h.esc(h.nameHref(model, lm))}">${h.esc(nameOf(lm))}</a>.`,
    `Open any year from ${firstYear} to ${latestYear} for its top 100 girls&rsquo; and boys&rsquo; names. Or jump by decade: the names below were given to the most babies in each one.`);
  const BG = ['var(--surface, #FFF7E6)', 'var(--tint-yellow, #F6C945)', 'var(--tint-pink, #F7BFD6)', 'var(--tint-mint, #7FC19A)', 'var(--tint-sun, #F39A2B)'];
  const cards = [];
  let k = 0;
  for (let d = Math.floor(firstYear / 10) * 10; d <= latestYear; d += 10, k++) {
    const a = Math.max(d, firstYear) - firstYear, b = Math.min(d + 9, latestYear) - firstYear;
    const g = decadeLeader(model, 'F', a, b), bo = decadeLeader(model, 'M', a, b);
    const ys = [];
    for (let y = a + firstYear; y <= b + firstYear; y++) ys.push(`<a class="yr-yp" href="/year/${y}/">${y}</a>`);
    cards.push(`<div class="card yr-dec" style="background:${BG[k % 5]}"><div class="yr-dh"><h2 class="ser yr-dn">${d}s</h2><a class="yr-open" href="/year/${a + firstYear}/">Open ${a + firstYear} &rarr;</a></div>
<div class="yr-dl">${moon(26)}<a class="ser" href="${h.esc(h.nameHref(model, g))}">${h.esc(nameOf(g))}</a>${sun(26)}<a class="ser" href="${h.esc(h.nameHref(model, bo))}">${h.esc(nameOf(bo))}</a></div>
<div class="yr-ys">${ys.join('')}</div></div>`);
  }
  body += `<section class="sec"><div class="g3 yr-decs">${cards.join('\n')}</div>
<p class="small yr-foot">Decade leaders are the names given to the most babies across that decade&rsquo;s years, as recorded by SSA.</p></section>`;

  const [gl, gn] = longestLeader(model, 'F'), [bl, bn] = longestLeader(model, 'M');
  const cs = streak(model, 'F', li);
  const list = (a) => a.map((s) => h.esc(nameOf(s))).join(' and ');
  const curLine = gl.includes(lf) ? '' : ` ${h.esc(nameOf(lf))} has led girls for the last ${cs === 1 ? 'year' : cs + ' years'}.`;
  body += `<section class="sec"><div class="card g12 yr-long"><div class="s8"><div class="yr-kick">The long view</div>
<h2 class="ser yr-lh">${list(gl)} ${gl.length > 1 ? 'were each' : 'was'} the #1 girls&rsquo; name for ${gn} years. ${list(bl)} ${bl.length > 1 ? 'each ' : ''}led boys for ${bn}.${curLine}</h2></div>
<div class="s4 yr-lp"><a class="pill on" href="/year/${latestYear}/">Open ${latestYear}</a><a class="pill" href="/year/${firstYear}/">Open ${firstYear}</a></div></div></section>`;

  out.push({
    path: 'year/index.html', url: '/year/', lastmod, sitemap: true,
    html: h.layout({
      title: `Baby names by year, ${firstYear} to ${latestYear} | NameSince`,
      description: `Top baby names for every year from ${firstYear} to ${latestYear}, from Social Security card applications.`,
      head: PCSS, canonical: '/year/', body, bodyClass: 'pg-year',
    }),
  });
  return out;
}
