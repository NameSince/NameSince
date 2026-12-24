// /turning/<age>/ (1..100) and /turning/ index (redesign v2, mockup Turning). Birth year = buildYear - age.
// Every number here is babies born that year (exact) or an "about" per-day / per-month estimate. Never "alive".
import { PCSS, GIRL, BOY, sun, moon, hero, listCard } from './year.mjs';

const cnt = (rec, sex, i) => (rec && rec[sex] ? rec[sex][i] || 0 : 0);
const ESTIMATE = "Estimate: spreads each year's births evenly. Data: SSA baby names.";
const FEATURED = [18, 21, 30, 40, 50, 65, 100];

export function render(model, h) {
  const out = [];
  const B = model.buildYear;
  const nm = (s) => model.names.get(s)?.name || s;
  const ages = [];
  for (let age = 1; age <= 100; age++) {
    const by = B - age;
    if (by > model.latestYear || by < model.firstYear) continue;
    ages.push(age);
  }
  const feat = FEATURED.filter((a) => ages.includes(a));
  const agePills = (age) => {
    const list = [...new Set([...feat, age])].filter(Boolean).sort((a, b) => a - b);
    return `<nav class="yr-pills" aria-label="Ages">${list.map((a) => a === age
      ? `<span class="pill on" aria-current="page">Turning ${a}</span>`
      : `<a class="pill" href="/turning/${a}/">Turning ${a}</a>`).join('')}<a class="pill" href="/turning/">All ages</a></nav>`;
  };

  for (const age of ages) {
    const by = B - age, i = by - model.firstYear;
    const url = `/turning/${age}/`;
    const tf = model.ranked.F[i][0], tm = model.ranked.M[i][0];
    const cf = cnt(model.names.get(tf), 'F', i), cm = cnt(model.names.get(tm), 'M', i);

    // Combined list (girls and boys entries merged by count), value = about per day.
    const merged = [];
    for (const sex of ['F', 'M']) for (const slug of model.ranked[sex][i].slice(0, 12)) merged.push({ slug, sex, c: cnt(model.names.get(slug), sex, i) });
    merged.sort((a, b) => b.c - a.c || a.slug.localeCompare(b.slug));
    const top = merged.slice(0, 10);
    const maxDay = Math.max(1, Math.round(top[0].c / 365));
    const rows = top.map((e, k) => {
      const d = Math.round(e.c / 365);
      return { rank: k + 1, href: h.esc(h.nameHref(model, e.slug)), name: `${h.esc(nm(e.slug))}<span class="sr-only"> (${e.sex === 'F' ? 'girls' : 'boys'})</span>`, value: `about ${h.fmt(d)}`, pct: Math.max(2, Math.round((d / maxDay) * 100)), color: e.sex === 'F' ? GIRL : BOY };
    });
    const lead = top[0];
    const leadDay = Math.round(lead.c / 365);
    const shareText = `About ${h.fmt(leadDay)} ${h.plural(nm(lead.slug))} turn ${age} today. Happy birthday!`;

    const tbl = (sex) => `<div class="tbl-wrap"><table class="tbl yr-tbl"><thead><tr><th class="rk" scope="col">#</th><th scope="col">Name</th><th class="n" scope="col">Were born in ${by}</th><th class="n" scope="col">About per day</th></tr></thead><tbody>${
      model.ranked[sex][i].slice(0, 25).map((slug, k) => {
        const c = cnt(model.names.get(slug), sex, i);
        return `<tr><td class="rk">${k + 1}</td><td>${h.nameLink(model, slug)}</td><td class="n">${h.fmt(c)}</td><td class="n">about ${h.fmt(Math.round(c / 365))}</td></tr>`;
      }).join('')}</tbody></table></div>`;

    const near = ages.filter((a) => Math.abs(a - age) <= 5 && a !== age).map((a) => `<a class="yr-yp" href="/turning/${a}/">${a}</a>`).join('');

    let body = hero('Birthday counter', `Who turns <span class="yr-hl b">${age}</span> today?`,
      `Babies born in ${by} turn ${age} in ${B}. For each name we estimate about how many of those babies were born on any one day of ${by} (the year&rsquo;s count divided by 365, so it always says &ldquo;about&rdquo;).`,
      `<p class="small yr-note turning-year" id="turning" data-build-year="${B}" data-age="${age}" data-latest="${model.latestYear}" hidden></p>${agePills(age)}`);

    body += `<section class="sec"><div class="g12 yr-tg">
${listCard(`Born ${by} &middot; about this many each day`, '', rows, { note: `Babies born in ${by}, as recorded by SSA. ${ESTIMATE}` }).replace('class="card yr-list"', 'class="card yr-list s7"')}
<div class="s5 yr-side">
<div class="card yr-share"><div class="yr-sk">Share card</div>
<p class="ser yr-st">About ${h.fmt(leadDay)} ${h.esc(h.plural(nm(lead.slug)))} turn ${age} today.</p>
<p class="small">${h.fmt(lead.c)} babies named ${h.esc(nm(lead.slug))} were born in ${by}. ${ESTIMATE}</p>
<div class="yr-sb"><button class="share-btn btn yr-dark" type="button" data-share-text="${h.esc(shareText)}" data-share-url="https://namesince.com${url}">Share</button><button class="pill yr-copy" type="button" data-copy="${h.esc(shareText + ' https://namesince.com' + url)}">Copy</button></div></div>
<div class="card yr-one"><h2 class="ser yr-h3">#1 that year</h2>
<div class="yr-dl">${moon(30)}<a class="ser" href="${h.esc(h.nameHref(model, tf))}">${h.esc(nm(tf))}</a>${sun(30)}<a class="ser" href="${h.esc(h.nameHref(model, tm))}">${h.esc(nm(tm))}</a></div>
<p class="small">${h.fmt(cf)} babies named ${h.esc(nm(tf))} and ${h.fmt(cm)} named ${h.esc(nm(tm))} were born in ${by} (as recorded by SSA). That is about ${h.fmt(Math.round(cf / 12))} and about ${h.fmt(Math.round(cm / 12))} a month, about ${h.fmt(Math.round(cf / 365))} and about ${h.fmt(Math.round(cm / 365))} a day.</p>
<p class="small">See every name of ${h.yearLink(by)}.</p></div>
</div></div></section>`;

    body += `<section class="sec"><h2 class="ser h2">Top 25 of ${by}</h2>
<div class="g2 yr-pair">
<div class="card yr-more"><h3 class="yr-lt">${moon(30)}<span>Girls born in ${by}</span></h3>${tbl('F')}</div>
<div class="card yr-more"><h3 class="yr-lt">${sun(30)}<span>Boys born in ${by}</span></h3>${tbl('M')}</div>
</div>
<p class="small yr-foot">Counts are babies born in ${by} with a Social Security card application, not a count of people today. &ldquo;About per day&rdquo; is the year&rsquo;s count divided by 365. ${ESTIMATE} Names given to fewer than 5 babies in a year are not included by SSA.</p></section>`;

    body += `<section class="sec"><div class="card yr-near"><h2 class="ser yr-h3">Other ages</h2><div class="yr-ys">${near}</div></div></section>`;

    out.push({
      path: `turning/${age}/index.html`, url, lastmod: model.dataDate, sitemap: true,
      html: h.layout({
        title: `Top names turning ${age} in ${B} (born ${by}) | NameSince`,
        description: `Most common names for babies born in ${by}, who turn ${age} in ${B}: ${nm(tf)}, ${nm(tm)} and more, with exact counts and about-per-day birthdays.`,
        head: PCSS, canonical: url, body, bodyClass: 'pg-year', scripts: ['/assets/turning.js'],
      }),
    });
  }

  // Index.
  const BG = ['var(--surface, #FFF7E6)', 'var(--tint-yellow, #F6C945)', 'var(--tint-pink, #F7BFD6)', 'var(--tint-mint, #7FC19A)', 'var(--tint-sun, #F39A2B)'];
  const milestones = feat.map((age, k) => {
    const i = B - age - model.firstYear;
    const g = model.ranked.F[i][0], b = model.ranked.M[i][0];
    return `<div class="card yr-dec" style="background:${BG[k % 5]}"><div class="yr-dh"><h2 class="ser yr-dn">Turning ${age}</h2><a class="yr-open" href="/turning/${age}/">Open &rarr;</a></div>
<p class="small">Born in ${B - age}</p>
<div class="yr-dl">${moon(26)}<a class="ser" href="${h.esc(h.nameHref(model, g))}">${h.esc(nm(g))}</a>${sun(26)}<a class="ser" href="${h.esc(h.nameHref(model, b))}">${h.esc(nm(b))}</a></div></div>`;
  }).join('\n');
  let body = hero('Birthday counter', `Names turning <span class="yr-hl b">1 to 100</span> in ${B}`,
    'Pick an age to see the most common names of babies born that year, and about how many share a birthday on any one day.',
    `<p class="small yr-note turning-year" id="turning" data-build-year="${B}" data-latest="${model.latestYear}" hidden></p>`);
  body += `<section class="sec"><h2 class="ser h2">Milestone birthdays</h2><div class="g3 yr-decs">${milestones}</div></section>`;
  body += `<section class="sec"><div class="card yr-near"><h2 class="ser yr-h3">Every age</h2><div class="yr-ys">${ages.map((a) => `<a class="yr-yp" href="/turning/${a}/">${a}</a>`).join('')}</div>
<p class="small">Ages are for ${B}: birth year = ${B} minus age. Counts are babies born that year from Social Security card applications. ${ESTIMATE}</p></div></section>`;
  out.push({
    path: 'turning/index.html', url: '/turning/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({ title: `Top names turning 1 to 100 in ${B} | NameSince`, description: `The most common names of babies born each year, by the age they turn in ${B}. Exact counts and about-per-day birthday estimates.`, head: PCSS, canonical: '/turning/', body, bodyClass: 'pg-year', scripts: ['/assets/turning.js'] }),
  });
  return out;
}
