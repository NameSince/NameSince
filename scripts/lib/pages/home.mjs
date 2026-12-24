// Home page (§5), redesign v2: painted hero with the big search, a popularity curve, the state cartogram,
// top 10 of the latest year, fastest risers + birthday counter, "born the same year as you", explore tiles
// and quick facts. Page CSS: /assets/p-home.css (+ /assets/p-statemap.css for the cartogram).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stateMapSection } from '../statemap.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.resolve(here, '../../../src/assets');

const SUN = '<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="#F39A2B" stroke="#1E1E1E" stroke-width="2.5"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M18 1v4M18 31v4M1 18h4M31 18h4"/></g><circle cx="14.5" cy="16.5" r="1.6" fill="#1E1E1E"/><circle cx="21.5" cy="16.5" r="1.6" fill="#1E1E1E"/><path d="M15 22q3 2 6 0" stroke="#1E1E1E" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const MOON = '<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><path d="M24 4a14 14 0 1 0 8 26A11 11 0 1 1 24 4z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="2.5" stroke-linejoin="round"/><circle cx="21" cy="17" r="1.6" fill="#1E1E1E"/><path d="M20 23q3 2 6 0" stroke="#D8482F" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const SPARK = (cls) => `<svg class="hm-spark ${cls}" aria-hidden="true" viewBox="0 0 34 34"><path d="M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z"/></svg>`;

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

function heroImage() {
  for (const f of ['hero.webp', 'hero.jpg', 'hero.png']) if (fs.existsSync(path.join(assets, f))) return '/assets/' + f;
  return null;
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
  const img = heroImage();
  const figure = img
    ? `<figure class="hm-fig"><img src="${img}" width="1600" height="900" alt="Gouache painting of a radiant sun and a crescent moon with faces, chasing each other across a blue sky" fetchpriority="high" decoding="async"></figure>`
    : `<figure class="hm-fig hm-fig-empty" aria-hidden="true"><span class="hm-fsun">${SUN}</span><span class="hm-fmoon">${MOON}</span></figure>`;

  // Curve names: this year's #1 girl and boy, then classics with an old peak.
  const curveSlugs = [];
  for (const s of [f1, m1, 'dorothy', 'jennifer', 'linda', 'michael', model.ranked.F[li][1]]) {
    if (s && rec(s) && !curveSlugs.includes(s) && curveSlugs.length < 5) curveSlugs.push(s);
  }

  const tries = curveSlugs.map((s, i) =>
    `<a class="pill${i === 0 ? ' on' : ''}" href="${href(s)}" data-curve="${i}">${h.esc(rec(s).name)}</a>`).join('');

  const hero = `<section class="sec g12 hm-hero" aria-labelledby="hm-h1">
${SPARK('sp1')}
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
<div class="hm-tries" aria-label="Try a name">${tries}</div>
<div id="result" class="result" aria-live="polite"></div>
</div>
${figure}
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
    return `<div class="hm-cv" data-curve-panel="${i}"${i ? ' hidden' : ''}>
<div class="hm-cv-top">
<div><div class="hm-k">Babies per year</div><div class="ser big hm-cv-name">${h.esc(r.name)}</div></div>
<div class="hm-stats">
<div class="hm-st"><div class="hm-st-k">${L}</div><div class="ser hm-st-v">${now ? h.fmt(now) : 'None'}</div></div>
<div class="hm-st y"><div class="hm-st-k">Rank</div><div class="ser hm-st-v">${rk ? '#' + h.fmt(rk) : 'Unranked'}</div></div>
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
  const curveSec = `<section class="sec hm-curve" aria-label="Popularity curve">
<div class="card hm-cv-card" id="hm-curve">${curveSlugs.map(curve).join('')}</div>
</section>`;

  // ---------- top 10 ----------
  const listCard = (sex, title, icon, color) => {
    const top = model.ranked[sex][li].slice(0, 10);
    const mx = Math.max(1, cnt(top[0], sex));
    const rows = top.map((s, i) => `<a class="row" href="${href(s)}"><span class="rk">${i + 1}</span><span class="ser name hm-nm">${h.esc(rec(s).name)}</span><span class="bar hidew hm-bar"><span style="width:${Math.round((cnt(s, sex) / mx) * 100)}%;background:${color}"></span></span><span class="hm-v">${h.fmt(cnt(s, sex))}</span></a>`).join('');
    return `<div class="card hm-list"><h3 class="hm-lh">${icon}${title}</h3><div class="hm-rows">${rows}</div></div>`;
  };
  const top10 = `<section class="sec" aria-labelledby="top-h">
<div class="hm-sh"><h2 class="ser h2" id="top-h">Top 10 of ${L}</h2><a class="pill" href="/year/${L}/">All of ${L} →</a></div>
<div class="g2 hm-g">${listCard('F', 'Girls', MOON, '#F7BFD6')}${listCard('M', 'Boys', SUN, '#F39A2B')}</div>
<p class="small hm-foot">Counts are babies born in ${L}, from Social Security card applications. Girls and boys as recorded by SSA.</p>
</section>`;

  // ---------- risers + birthday ----------
  const riseRows = (sex, color) => {
    const rs = risers(model, sex, li);
    const mx = Math.max(1, ...rs.map((r) => r.gain));
    return rs.map((r, i) => `<a class="row" href="${href(r.slug)}"><span class="rk">${i + 1}</span><span class="ser name hm-rn">${h.esc(rec(r.slug).name)}</span><span class="hm-rg"><span class="hidew hm-rbar" style="width:${Math.max(12, Math.round((r.gain / mx) * 170))}px;background:${color}"></span><span class="hm-gain">+${h.fmt(r.gain)}</span></span></a>`).join('');
  };
  const topRiser = (() => {
    const a = risers(model, 'F', li, 1)[0], b = risers(model, 'M', li, 1)[0];
    return Math.max(a?.gain || 0, b?.gain || 0);
  })();
  const riseBday = `<section class="sec g12 hm-rb">
${L > F0 ? `<div class="card s7 hm-rise" aria-labelledby="rise-h">
<input type="radio" class="sm-r hm-rf" name="rise-sex" id="rise-f" checked>
<input type="radio" class="sm-r hm-rm" name="rise-sex" id="rise-m">
<div class="hm-rh"><h2 class="ser hm-h2c" id="rise-h">Fastest risers</h2>
<div class="seg sm-seg hm-seg" role="group" aria-label="Show risers for"><label for="rise-f" class="hm-lf">Girls</label><label for="rise-m" class="hm-lm">Boys</label></div></div>
<div class="hm-rl hm-f">${riseRows('F', '#F7BFD6')}</div>
<div class="hm-rl hm-m">${riseRows('M', '#F39A2B')}</div>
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
  const years = [];
  for (let y = L; y >= F0; y--) years.push(`<option value="${y}"${y === exY ? ' selected' : ''}>${y}</option>`);
  const born = `<section class="sec" aria-labelledby="same-h">
<div class="card hm-born">
<div>
<div class="hm-k gr">Born the same year as you</div>
<h2 class="ser hm-h2b" id="same-h">How many babies got your name?</h2>
<form id="same-form" class="hm-bform">
<label class="sm-sr" for="same-name">First name</label><input id="same-name" type="text" class="fld" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="${h.esc(rec(exSlug).name)}">
<label class="sm-sr" for="same-year">Birth year</label><select id="same-year" class="sel">${years.join('')}</select>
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
  const body = hero + curveSec + map + top10 + riseBday + born + explore + facts;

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
    head: `<link rel="stylesheet" href="/assets/p-home.css">\n<link rel="stylesheet" href="/assets/p-statemap.css">\n${img ? `<link rel="preload" as="image" href="${img}">\n` : ''}<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>`,
    body,
    scripts: ['/assets/search.js', '/assets/birthday.js'],
  });
  return [{ path: 'index.html', url: '/', html, lastmod: model.dataDate }];
}
