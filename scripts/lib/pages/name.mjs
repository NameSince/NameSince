// Per-name pages: /name/<slug>/ for every slug in model.pageSlugs (blueprint §6, §11).
// render(model, h) -> [{ path, html, url, lastmod, sitemap }]
import { doubleMetaphone } from '../metaphone.mjs';
import { nameChart, drawnSexes } from '../chart.mjs';
import { aboutCount, ALIVE_NOTE } from '../alive.mjs';

const SIMILAR_SPELLINGS_MAX = 12;
const SIMILAR_PEAK_MAX = 8;
const BDAY_AGES = [18, 30, 40, 50];

// ---------- indexes, built once per model ----------

function buildIndexes(model) {
  const { names, pageSlugs } = model;
  // Similar spellings: same Double Metaphone primary code AND same first letter.
  const groups = new Map();
  const keyOf = new Map();
  for (const rec of names.values()) {
    const code = doubleMetaphone(rec.name)[0];
    if (!code) continue;
    const key = rec.slug[0] + ':' + code;
    keyOf.set(rec.slug, key);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = []));
    g.push(rec);
  }
  // Keep each group sorted by total desc and trimmed (a page shows at most MAX others).
  for (const [k, g] of groups) {
    g.sort((a, b) => b.total - a.total);
    if (g.length > SIMILAR_SPELLINGS_MAX + 1) g.length = SIMILAR_SPELLINGS_MAX + 1;
    if (g.length < 2) groups.delete(k);
  }
  // Similar peak year: page names bucketed by peak year + dominant sex, top few per bucket.
  const peaks = new Map();
  for (const slug of pageSlugs) {
    const rec = names.get(slug);
    const key = rec.peakYear + dominant(rec);
    let b = peaks.get(key);
    if (!b) peaks.set(key, (b = []));
    b.push(rec);
  }
  for (const b of peaks.values()) {
    b.sort((a, c) => c.total - a.total);
    if (b.length > SIMILAR_PEAK_MAX + 1) b.length = SIMILAR_PEAK_MAX + 1;
  }
  return { groups, keyOf, peaks };
}

const dominant = (rec) => (rec.totalF >= rec.totalM ? 'F' : 'M');

// ---------- small helpers ----------

function pct(part, whole) {
  if (!whole) return '0%';
  const p = (part / whole) * 100;
  if (p > 0 && p < 0.1) return 'under 0.1%';
  if (p < 100 && p > 99.9) return 'over 99.9%';
  const r = p >= 10 || p === 0 ? Math.round(p) : Math.round(p * 10) / 10;
  if (r === 100 && part < whole) return (Math.floor(p * 10) / 10) + '%';
  return r + '%';
}

function seriesJson(rec, li, firstYear, rankSexes) {
  // arrays run from rec.first to latest year; RF/RM (rank, 0 = not ranked) only for drawn sexes
  const s = rec.first - firstYear;
  const out = (arr) => (arr ? '[' + Array.prototype.slice.call(arr, s, li + 1).join(',') + ']' : 'null');
  let r = '';
  for (const x of rankSexes) if (rec.rank && rec.rank[x]) r += `,"R${x}":${out(rec.rank[x])}`;
  return `{"first":${rec.first},"F":${out(rec.F)},"M":${out(rec.M)}${r}}`;
}

// ---------- page ----------

export function render(model, h) {
  const t0 = Date.now();
  const idx = buildIndexes(model);
  const { firstYear, latestYear, Y } = model;
  const li = Y - 1;
  const pages = [];
  const ctx = { model, h, idx, firstYear, latestYear, li };
  for (const slug of model.pageSlugs) {
    const rec = model.names.get(slug);
    if (!rec) continue;
    pages.push({
      path: `name/${slug}/index.html`,
      url: `/name/${slug}/`,
      lastmod: model.dataDate,
      sitemap: true,
      html: page(ctx, rec),
    });
  }
  if (process.env.NAMESINCE_DEBUG) console.log(`name pages: ${pages.length} in ${Date.now() - t0} ms`);
  return pages;
}

const DOT_F = '<span class="nm-dot nm-dot-f" aria-hidden="true"></span>';
const DOT_M = '<span class="nm-dot nm-dot-m" aria-hidden="true"></span>';
const RANK_YEARS = [2000, 1975, 1950];
const TILE_BG = ['cream', 'pink', 'yellow', 'mint'];

function page(ctx, rec) {
  const { model, h, idx, firstYear, latestYear, li } = ctx;
  const { esc, fmt } = h;
  const N = rec.name;
  const eN = esc(N);
  const Ns = h.plural(N);
  const dom = dominant(rec);
  const other = dom === 'F' ? 'M' : 'F';
  const domTot = dom === 'F' ? rec.totalF : rec.totalM;
  const othTot = dom === 'F' ? rec.totalM : rec.totalF;
  const latestF = rec.F ? rec.F[li] : 0;
  const latestM = rec.M ? rec.M[li] : 0;
  const latest = latestF + latestM;
  const rkArr = { F: rec.rank && rec.rank.F, M: rec.rank && rec.rank.M };
  const rankAt = (s, i) => (rkArr[s] ? rkArr[s][i] : 0);
  const rankOf = { F: rankAt('F', li), M: rankAt('M', li) };
  const both = othTot > 0 && othTot >= rec.total * 0.1;
  const url = `/name/${rec.slug}/`;
  const sexWord = h.SEX;

  // ---- fact sentences (plain text, what search engines show) ----
  const peakSentence = `${N} peaked in ${rec.peakYear} with ${fmt(rec.peakCount)} babies.`;
  const peakHtml1 = `${eN} peaked in ${h.yearLink(rec.peakYear)} with ${fmt(rec.peakCount)} babies.`;
  let rankSentence, rankHtml, latestSentence = '';
  if (latest > 0) {
    const r = [];
    const order = rankOf[dom] ? [dom, other] : [other, dom];
    for (const s of order) if (rankOf[s] && (s === dom || both || rankOf[s] <= 1000)) r.push(`#${fmt(rankOf[s])} for ${sexWord[s]}`);
    const sexNote = r.length > 1 ? ' (as recorded by SSA)' : '';
    if (!r.length) r.push('outside the ranks');
    rankSentence = `In ${latestYear} it ranked ${r.join(' and ')}${sexNote}.`;
    latestSentence = r[0] === 'outside the ranks'
      ? `In ${latestYear}, ${fmt(latest)} were born.`
      : `In ${latestYear}, ${fmt(latest)} were born, ranking ${r.join(' and ')}${sexNote}.`;
    rankHtml = `In ${h.yearLink(latestYear)}, ${fmt(latest)} babies named ${eN} were born, ranking ${r.join(' and ')}${sexNote}.`;
  } else {
    const lastYear = lastUsedYear(rec, li, firstYear);
    rankSentence = `${N} was not in the ${latestYear} data (fewer than 5 babies or none).`;
    rankHtml = `${eN} does not appear in the ${latestYear} data, so fewer than 5 babies (or none) got the name that year.` +
      (lastYear ? ` It was last recorded in ${h.yearLink(lastYear)}.` : '');
  }
  // years in a row at #1 (dominant sex), counted back from the latest year
  let run = 0;
  if (rankOf[dom] === 1) { for (let i = li; i >= 0 && rankAt(dom, i) === 1; i--) run++; }
  const runHtml = run >= 2 ? ` It has been the #1 name for ${sexWord[dom]} ${run} years in a row.` : '';
  const facts = [`Since ${rec.first}, ${fmt(rec.total)} babies named ${eN} were born, as counted on Social Security card applications.`];
  if (both) facts.push(`${eN} is given to both boys and girls: ${pct(rec.totalF, rec.total)} girls and ${pct(rec.totalM, rec.total)} boys, as recorded by SSA.`);
  // "About 1 in every N": the latest year's count against all babies of that sex in SSA's data
  // (model.totals = every baby in the yob file after the junk filter, so names under 5 are not in it).
  const shareSexes = latest > 0
    ? ['F', 'M'].filter((s) => (s === 'F' ? latestF : latestM) > 0 && (s === dom || both || !(dom === 'F' ? latestF : latestM)))
    : [];
  shareSexes.sort((a, b) => (a === dom ? -1 : b === dom ? 1 : 0));
  const oneIn = shareSexes.map((s) => {
    const c = s === 'F' ? latestF : latestM;
    return `1 in every ${fmt(Math.max(1, Math.round(model.totals[s][li] / c)))} baby ${sexWord[s]}`;
  });
  const shareTail = oneIn.length > 1
    ? `about ${oneIn.join(' and ')} were named ${N}, as recorded by SSA.`
    : `about ${oneIn[0]} recorded by SSA was named ${N}.`;
  const shareSentence = oneIn.length ? `That year ${shareTail}` : '';
  if (oneIn.length) facts.push(esc(`In ${latestYear}, ${shareTail}`));
  const countLead = `${fmt(rec.total)} babies named ${N} were born in the US since ${rec.first} (SSA).`;
  // §13 alive-today estimate (life tables); absent -> page renders exactly as before
  const al = rec.alive && model.aliveRef ? rec.alive : null;
  const alFew = al ? al.n < 10 : false;
  const alAbout = al ? aboutCount(al.n) : '';
  const alAvg = al ? Math.round(al.avg) : 0;
  // Questions in the words people search with (Search Console, 2026-12-29), each answered right under it.
  let description = `${countLead} ${peakSentence} ${rankSentence}`;
  if (al && !alFew) {
    description = `How many people are named ${N}? About ${alAbout} in the US are estimated alive today, average age ${alAvg}. ${fmt(rec.total)} babies named ${N} were born since ${rec.first}.`;
    if (latest > 0 && description.length + latestSentence.length + 1 <= 175) description += ` ${latestSentence}`;
  } else if (latest > 0) {
    description = `${countLead} ${latestSentence} ${peakSentence}`;
    if (description.length > 165) description = `${countLead} ${latestSentence}`;
  }
  const tQ = `How many people are named ${N}? ${N} name popularity`;
  const tBase = al && !alFew ? tQ : `${N} name popularity: ${fmt(rec.total)} US babies since ${rec.first}`;
  const title = tBase.length + 12 <= 64 ? `${tBase} | NameSince` : tBase;
  const qas = [];
  if (al) qas.push([`How many people are named ${N}?`, alFew
    ? `Fewer than 10 people named ${N} are estimated to be alive in the US today.`
    : `About ${alAbout} people named ${N} are estimated to be alive in the US today. Their estimated average age is ${alAvg} (median ${al.median}).`, ALIVE_NOTE]);
  qas.push([`How many ${Ns} are there in the world?`, al && !alFew
    ? `There is no worldwide count of ${Ns}. SSA data covers the US only: about ${alAbout} people named ${N} are estimated to be alive in the US today, and ${fmt(rec.total)} babies named ${N} were born there since ${rec.first}.`
    : `There is no worldwide count of ${Ns}. SSA data covers the US only: ${fmt(rec.total)} babies named ${N} were born there since ${rec.first}.`]);
  qas.push([latest > 0 ? `How many babies were named ${N} in ${latestYear}?` : `How many babies were named ${N}?`,
    `${latest > 0 ? `In ${latestYear}, ${fmt(latest)} babies named ${N} were born in the US. ` : ''}Since ${rec.first}, ${fmt(rec.total)} babies named ${N} were born, counted on Social Security card applications.`]);
  qas.push([`How popular is the name ${N}?`, `${latest > 0 ? rankSentence.replace(/^In (\d+) it/, `In $1 ${N}`) : rankSentence} ${peakSentence}`]);
  if (shareSentence) qas.push([`How common is the name ${N}?`, `In ${latestYear}, ${shareTail}`]);
  const qa = `<section class="sec nm-sec-tight"><div class="card nm-qa">
${qas.map(([q, a, note], i) => `<h2 class="nm-card-h${i ? ' nm-qa-h2' : ''}">${esc(q)}</h2>
<p>${esc(a)}</p>${note ? `\n<p class="small nm-alive-note">${esc(note)}</p>` : ''}`).join('\n')}
</div></section>`;
  const faqLd = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qas.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>`;

  // ---- hero ----
  const sexChip = both
    ? `<span class="chip nm-chip-both">${DOT_F}${DOT_M}Girls and boys</span>`
    : dom === 'F' ? `<span class="chip nm-chip-f">${DOT_F}Girls’ name</span>` : `<span class="chip nm-chip-m">${DOT_M}Boys’ name</span>`;
  const rs = ['F', 'M'].filter((s) => rankOf[s]).sort((a, b) => rankOf[a] - rankOf[b]);
  const rankChip = latest > 0 && rs.length
    ? `<span class="chip nm-chip-rank">#${fmt(rankOf[rs[0]])}${both ? ' ' + sexWord[rs[0]] : ''} in ${latestYear}</span>` : '';
  const split = rec.totalF && rec.totalM
    ? `${fmt(rec.totalF)} girls and ${fmt(rec.totalM)} boys, as recorded by SSA`
    : `all ${sexWord[dom]}, as recorded by SSA`;
  const shareTotal = `${fmt(rec.total)} babies named ${N} were born since ${rec.first}. ${peakSentence}`;
  const hero = `<section class="sec nm-hero">
<div class="nm-hero-main">
<nav class="crumbs nm-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <span aria-current="page">${eN}</span></nav>
<div class="nm-chips">${sexChip}${rankChip}</div>
<h1 class="ser nm-h1" style="--nl:${Math.max(N.length, 4)}"><span class="nm-big">${eN}</span> <span class="nm-sub">baby name popularity since ${rec.first}</span></h1>
<p class="lede">${rankHtml}${runHtml} ${peakHtml1}</p>
</div>
<div class="card nm-total">
<div class="nm-k">Since ${rec.first}</div>
<div class="ser nm-total-n">${fmt(rec.total)}</div>
<p class="small">babies named ${eN} were born · first recorded ${rec.first} · ${split}</p>${al ? `
<p class="small nm-total-alive">${alFew ? 'fewer than 10 estimated alive today' : `about ${alAbout} estimated alive today, average age ${alAvg}`}</p>` : ''}
<button type="button" class="share-btn pill" data-share-text="${esc(shareTotal)}" data-share-url="https://namesince.com${url}">Share</button>
</div>
</section>`;

  // ---- chart ----
  const xStart = Math.max(firstYear, Math.floor(rec.first / 10) * 10);
  const xs = xStart - firstYear;
  const sl = (a) => (a ? a.subarray(xs, li + 1) : null);
  const summary = `${peakSentence} ${rankSentence} Since ${rec.first}, ${fmt(rec.total)} babies were named ${N}: ${fmt(rec.totalF)} girls and ${fmt(rec.totalM)} boys, as recorded by SSA.`;
  const series = { first: xStart, F: sl(rec.F), M: sl(rec.M) };
  const { sexes } = drawnSexes(series);
  const svg = nameChart(series, { name: N, summary, legend: false });
  const legend = sexes.length === 2 ? '<ul class="nm-legend"><li class="girls">Girls</li><li class="boys">Boys</li></ul>' : '';
  const hidden = [];
  for (const s of ['F', 'M']) {
    const tot = s === 'F' ? rec.totalF : rec.totalM;
    if (tot > 0 && !sexes.includes(s)) hidden.push(`${fmt(tot)} ${sexWord[s]} (under 1%, not drawn)`);
  }
  const hasRank = sexes.some((s) => rkArr[s]);
  const labN = `Babies per year · ${xStart} → ${latestYear}`;
  const labR = `Rank per year · #1 is the most popular`;

  // ---- decade table ----
  const rows = [];
  for (let d = Math.floor(rec.first / 10) * 10; d <= latestYear; d += 10) {
    let f = 0, m = 0;
    for (let y = Math.max(d, firstYear); y < d + 10 && y <= latestYear; y++) {
      const i = y - firstYear;
      if (rec.F) f += rec.F[i];
      if (rec.M) m += rec.M[i];
    }
    rows.push(`<tr><td>${d}s</td><td>${fmt(f)}</td><td>${fmt(m)}</td></tr>`);
  }
  const table = `<details class="nm-table"><summary>Table: babies named ${eN} by decade</summary>
<table class="tbl"><thead><tr><th scope="col">Decade</th><th scope="col">Girls</th><th scope="col">Boys</th></tr></thead><tbody>${rows.join('')}</tbody></table>
<p class="small">Girls and boys as recorded by SSA.${latestYear % 10 !== 9 ? ` The ${Math.floor(latestYear / 10) * 10}s run through ${latestYear}.` : ''}</p></details>`;

  // ---- year slider (src/assets/chart.js wires it to #series; readout prefilled for the latest year) ----
  const rkOrder = (rkArr[dom] && sexes.includes(dom) ? [dom] : []).concat(rkArr[other] && sexes.includes(other) ? [other] : []);
  const slider = `<div class="nm-yr" id="nm-yr" data-name="${eN}" data-ranks="${rkOrder.join('')}">
<div class="nm-yr-top"><label class="nm-k" for="nm-yr-in">Slide to any year</label><output class="ser nm-yr-y" id="nm-yr-out" for="nm-yr-in">${latestYear}</output></div>
<input type="range" class="nm-yr-in" id="nm-yr-in" min="${rec.first}" max="${latestYear}" step="1" value="${latestYear}" aria-describedby="nm-yr-txt" style="--p:100%">
<div class="nm-yr-ends small" aria-hidden="true"><span>${rec.first}</span><span>${latestYear}</span></div>
<p class="nm-yr-txt" id="nm-yr-txt">${yearReadout(h, N, latestYear, latestF, latestM, rkOrder.map((s) => [s, rankOf[s]]))}</p>
<p class="sr-only" id="nm-yr-live" aria-live="polite"></p>
</div>`;

  const chart = `<section class="sec"><div class="card nm-chart-card">
<div class="nm-chart-head"><h2 class="nm-k" id="chart-label" data-n="${esc(labN)}" data-r="${esc(labR)}">${esc(labN)}</h2>${legend}${hasRank ? '<div class="seg nm-seg" id="chart-view" role="group" aria-label="Chart view" hidden><button type="button" class="on" aria-pressed="true" data-chart-view="n">Babies</button><button type="button" aria-pressed="false" data-chart-view="r">Rank</button></div>' : ''}</div>
<figure class="nm-chart">${svg}
<figcaption class="small">Babies per year from Social Security card applications, ${xStart} to ${latestYear}. Girls and boys as recorded by SSA.${hidden.length ? ' Also ' + hidden.join(' and ') + '.' : ''}</figcaption>
</figure>
${slider}
${table}
</div></section>
<script type="application/json" id="series">${seriesJson(rec, li, firstYear, hasRank ? sexes : [])}</script>`;

  // ---- rank tiles: latest year, then 2000, 1975, 1950 (dominant sex) ----
  const tileYears = [latestYear, ...RANK_YEARS.filter((y) => y < latestYear && y >= firstYear)];
  const tiles = tileYears.map((y, k) => {
    const i = y - firstYear;
    const r = rankAt(dom, i);
    const c = rec[dom] ? rec[dom][i] : 0;
    const o = rankAt(other, i);
    const big = r ? `#${fmt(r)}` : 'Not ranked';
    const sub = c ? `${fmt(c)} ${c === 1 ? (dom === 'F' ? 'girl' : 'boy') : sexWord[dom]}` : (y < rec.first ? 'not recorded yet' : 'fewer than 5 babies');
    const oth = both && o ? `, #${fmt(o)} for ${sexWord[other]}` : '';
    return `<a class="card nm-rank nm-bg-${TILE_BG[k]}" href="/year/${y}/"><span class="nm-k">Rank ${y}${both ? ', ' + sexWord[dom] : ''}</span><span class="ser nm-rank-n${r ? '' : ' nm-none'}">${big}</span><span class="small">${sub}${oth}</span></a>`;
  }).join('');
  const tilesHtml = `<section class="sec nm-sec-tight"><h2 class="sr-only">Rank by year</h2><div class="nm-ranks">${tiles}</div>${both ? '<p class="small nm-note">Ranks for girls and boys as recorded by SSA.</p>' : ''}</section>`;

  // ---- birthday box (build-time fallback; /assets/birthday.js upgrades it from #series) ----
  const by = model.buildYear;
  const bdayItems = [];
  for (const age of BDAY_AGES) {
    const y = by - age;
    if (y > latestYear || y < firstYear) continue;
    const i = y - firstYear;
    const c = (rec.F ? rec.F[i] : 0) + (rec.M ? rec.M[i] : 0);
    bdayItems.push(`<li><strong class="ser">${fmt(c)}</strong> ${esc(c === 1 ? N : Ns)} were born in ${y} and turn ${age} in ${by}</li>`);
  }
  const bday = `<section class="sec nm-sec-tight"><div id="bday" class="card bday nm-bday" data-name="${eN}" data-plural="${esc(Ns)}" data-build-year="${by}">
<h2>${esc(Ns)} turning 18, 30, 40 and 50 in ${by}</h2>
<ul class="bday-list">${bdayItems.join('')}</ul>
<p class="note">Counts of babies born each year from SSA data.</p>
</div></section>`;

  // ---- similar spellings (each its own count, never merged) ----
  let spellHtml = '';
  const g = idx.groups.get(idx.keyOf.get(rec.slug));
  if (g) {
    const others = g.filter((r) => r !== rec).slice(0, SIMILAR_SPELLINGS_MAX);
    if (others.length) {
      spellHtml = `<div class="card nm-spell"><h2 class="nm-card-h">Similar spellings · counted separately</h2>
<p class="small nm-muted">Names that sound alike and start with the same letter. Each spelling is counted on its own, babies since its first year.</p>
<div class="nm-rows${others.length > 6 ? ' nm-cols' : ''}">${others.map((r) => `<a class="row" href="${h.nameHref(model, r.slug)}"><span class="ser name">${esc(r.name)}</span><span class="nm-n">${fmt(r.total)}</span></a>`).join('')}</div>
</div>`;
    }
  }

  // ---- where it leads: top states ----
  let statesHtml = '';
  if (model.states && rec.states) {
    const useLatest = rec.states.latest && rec.states.latest.length > 0;
    const list = (useLatest ? rec.states.latest : rec.states.allTime || []).slice(0, 5);
    if (list.length) {
      const when = useLatest ? `in ${latestYear}` : `from ${model.stateYears[0]} to ${latestYear}`;
      let n1 = 0;
      if (useLatest) for (const st of model.states.values()) { const t = st.latestTop && st.latestTop[dom]; if (t && t[0] && t[0][0] === rec.slug) n1++; }
      const [topCode, topCount] = list[0];
      const topSt = model.states.get(topCode);
      const topName = topSt ? topSt.name : topCode;
      const big = n1 ? `#1 in ${n1} ${n1 === 1 ? 'state' : 'states'}` : `Most in ${esc(topName)}`;
      const lead = n1 ? `The top name for ${sexWord[dom]} in ${n1 === 1 ? 'one state' : n1 + ' states'} in ${latestYear}, as recorded by SSA.` : `Most babies named ${eN} ${when}.`;
      const items = list.map(([code, count]) => {
        const st = model.states.get(code);
        return `<a class="row" href="${st ? `/state/${st.slug}/` : '/state/'}"><span class="nm-st">${esc(st ? st.name : code)}</span><span class="nm-n">${fmt(count)}</span></a>`;
      }).join('');
      const shareText = `There were ${fmt(topCount)} ${topCount === 1 ? N : Ns} born in ${topName} ${when}.`;
      statesHtml = `<div class="card nm-states"><h2 class="nm-k nm-k-mint">Where it leads</h2>
<div class="ser nm-states-big">${big}</div>
<p class="small">${lead}</p>
<h3 class="nm-card-h3">Top states ${when}</h3>
<div class="nm-rows">${items}</div>
<p class="small">${esc(shareText)}</p>
<div class="nm-btns"><button type="button" class="share-btn pill" data-share-text="${esc(shareText)}" data-share-url="https://namesince.com${url}">Copy link</button><a class="pill" href="/state/">See the map →</a></div>
</div>`;
    }
  }
  const pairHtml = spellHtml || statesHtml
    ? `<section class="sec nm-sec-tight"><div class="nm-pair${spellHtml && statesHtml ? '' : ' nm-one'}">${spellHtml}${statesHtml}</div></section>` : '';

  // ---- similar peak year ----
  const near = [];
  for (const y of [rec.peakYear - 1, rec.peakYear, rec.peakYear + 1]) {
    const b = idx.peaks.get(y + dom);
    if (b) for (const r of b) if (r !== rec) near.push(r);
  }
  near.sort((a, b) => b.total - a.total);
  const peakList = near.slice(0, SIMILAR_PEAK_MAX);
  const peakSec = peakList.length ? `<section class="sec nm-sec-tight"><div class="card nm-peaks nm-bg-${dom === 'F' ? 'pink' : 'yellow'}"><h2 class="nm-card-h">${dom === 'F' ? 'Girl' : 'Boy'} names that peaked around ${rec.peakYear}</h2>
<ul class="nm-pills">${peakList.map((r) => `<li><a class="pill" href="${h.nameHref(model, r.slug)}"><span class="ser">${esc(r.name)}</span><small>${r.peakYear}</small></a></li>`).join('')}</ul>
<p class="small">Top ${sexWord[dom]} names by total babies with a peak in ${rec.peakYear - 1}, ${rec.peakYear} or ${rec.peakYear + 1}. See all names from ${h.yearLink(rec.peakYear)}.</p>
</div></section>` : '';

  const crumbs = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://namesince.com/"},{"@type":"ListItem","position":2,"name":${JSON.stringify(N)},"item":"https://namesince.com${url}"}]}</script>`;

  const body = `${hero}
${chart}
${tilesHtml}
${bday}
${pairHtml}
${peakSec}
${qa}
<section class="sec nm-sec-tight"><ul class="nm-facts small">${facts.map((f) => `<li>${f}</li>`).join('')}</ul>
<p class="small">Names given to fewer than 5 babies in a year are not included by SSA. Early years are low because many people born before 1937 never applied for a Social Security card.</p></section>`;

  return h.layout({
    title,
    description,
    canonical: url,
    head: '<link rel="stylesheet" href="/assets/p-name.css">\n' + crumbs + '\n' + faqLd,
    body,
    bodyClass: 'page-name',
    scripts: ['/assets/scrub.js', '/assets/chart.js', '/assets/birthday.js'],
  });
}

function lastUsedYear(rec, li, firstYear) {
  for (let i = li; i >= 0; i--) {
    if ((rec.F && rec.F[i]) || (rec.M && rec.M[i])) return firstYear + i;
  }
  return 0;
}

/** Readout sentence for one year (chart.js builds the same sentence in the browser). */
function yearReadout(h, N, y, f, m, ranks) {
  const { esc, fmt, SEX } = h;
  const t = f + m;
  const yl = `<a href="/year/${y}/">${y}</a>`;
  let s;
  if (!t) s = `In ${yl}, no babies named ${esc(N)} were recorded by SSA (fewer than 5 or none).`;
  else {
    const parts = [];
    if (f) parts.push(`${fmt(f)} ${f === 1 ? 'girl' : 'girls'}`);
    if (m) parts.push(`${fmt(m)} ${m === 1 ? 'boy' : 'boys'}`);
    s = `In ${yl}, ${fmt(t)} ${t === 1 ? 'baby' : 'babies'} named ${esc(N)} ${t === 1 ? 'was' : 'were'} born (${parts.join(', ')}, as recorded by SSA).`;
  }
  if (ranks.length) s += ' Rank: ' + ranks.map(([x, r]) => (r ? `#${fmt(r)} for ` : 'not ranked for ') + SEX[x]).join(', ') + '.';
  return s;
}
