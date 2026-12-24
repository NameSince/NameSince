// Territory pages: /territory/ index, /territory/puerto-rico/, /territory/other-territories/. Needs model.territories.
// SSA publishes territory data separately; these babies are NOT in national totals.
// Same visual language as the state pages (pieces shared from state.mjs, CSS in p-state.css).
import { sun, moon, sparks, topCard, runCard, longestRun, span, yearData, yearOptions, PICK_JS } from './state.mjs';

const PCSS = '<link rel="stylesheet" href="/assets/p-state.css">';
const SEP = 'SSA publishes territory data separately; these babies are not in the national totals.';

export function render(model, h) {
  if (!model.territories || !model.territories.size) return [];
  const out = [];
  const lastmod = model.dataDate;
  const L = model.latestYear;
  const nm = (s) => model.names.get(s)?.name || s.charAt(0).toUpperCase() + s.slice(1);
  const recs = [...model.territories.values()];
  const SEXW = { F: 'girls', M: 'boys' };
  const sepNote = (y0) => `<p class="small st-note">${SEP} Territory data since ${y0}. Names given to fewer than 5 babies in a year in that area are not included by SSA.</p>`;
  const short = (t) => (t.code === 'PR' ? 'Puerto Rico' : 'Guam, USVI, American Samoa and N. Mariana Islands');

  for (const t of recs) {
    const ty = t.years, ti = ty.length - 1, y0 = ty[0];
    const f = t.totals.F[ti], m = t.totals.M[ti];
    const topF = t.latestTop.F[0], topM = t.latestTop.M[0];
    let allF = 0, allM = 0;
    for (let k = 0; k < ty.length; k++) { allF += t.totals.F[k]; allM += t.totals.M[k]; }
    const isPR = t.code === 'PR';
    const where = isPR ? 'Puerto Rico' : 'Guam, the US Virgin Islands, American Samoa and the Northern Mariana Islands';
    const inWhere = `in ${where}`;
    const W = h.esc(where);
    const subj = isPR ? 'Puerto Rico names its babies' : 'These islands name their babies';
    const h1 = topF && topM
      ? `${subj} <span class="st-pk">${h.esc(nm(topF[0]))}</span> and <span class="st-yl">${h.esc(nm(topM[0]))}</span>.`
      : `Baby names ${W}`;

    const distinct = (t.distinct || []).slice(0, 12);
    const distinctHtml = distinct.length
      ? `<div class="st-pills">${distinct.map((d) => `<a class="pill" href="${h.esc(h.nameHref(model, d.slug))}"><span class="st-dot ${d.sex === 'F' ? 'st-g' : 'st-b'}" aria-hidden="true"></span>${h.esc(nm(d.slug))} <span class="st-x">${d.ratio.toFixed(1)}&times;</span><span class="sr-only"> times more common, ${SEXW[d.sex]}</span></a>`).join('')}</div><p class="small st-ink2">Share of ${L} babies of that sex here compared with the share across the 50 states and DC. Only names given to at least 25 babies here.</p>`
      : `<p class="body">Too few babies per name here in ${L} to compare fairly with the national numbers (we need at least 25 babies with a name).</p>`;

    const lr = longestRun(t);
    const lrHtml = lr ? `<div class="card s5 st-fact"><div class="ser st-big">${h.esc(nm(lr.slug))} ${lr.to === L ? `has led ${SEXW[lr.sex]} here since ${lr.from}` : `led ${SEXW[lr.sex]} here until ${lr.to}`}.</div><p class="small st-ink2">The #1 ${SEXW[lr.sex]}' name every year from ${span(lr)}, ${lr.to - lr.from + 1} years in a row: the longest #1 run in the territory data since ${y0}.</p></div>` : '';

    const url = `/territory/${t.slug}/`;
    const shareText = topF ? `There were ${h.fmt(topF[1])} ${h.plural(nm(topF[0]))} born ${inWhere} in ${L}.` : '';
    const body = `${sparks()}<section class="sec st-hero">
<div class="chip st-eyebrow"><a href="/territory/">US territories</a>&nbsp;&middot; ${h.esc(short(t))} &middot; ${L}</div>
<h1 class="ser h1">${h1}</h1>
<p class="lede"><strong>${SEP}</strong> Data since ${y0}. In ${L}, Social Security card applications show ${h.fmt(f)} girls and ${h.fmt(m)} boys born ${h.esc(inWhere)} (as recorded by SSA).</p>
${isPR ? '' : '<p class="small st-ink2 st-mt">SSA combines Guam, the US Virgin Islands, American Samoa and the Northern Mariana Islands into one file.</p>'}
<div class="st-pick">
<label class="sr-only" for="st-year">Year</label><select id="st-year" class="sel">${yearOptions(ty, L)}</select>
<a class="pill" href="/territory/">All territories &rarr;</a><a class="pill" href="/state/">All states &rarr;</a>
${shareText ? `<button class="share-btn pill" type="button" data-share-text="${h.esc(shareText)}" data-share-url="https://namesince.com${url}">Share</button>` : ''}
</div>
<p class="small st-out" id="st-out" data-where="${h.esc(isPR ? 'in Puerto Rico' : 'here')}" aria-live="polite">${topF && topM ? `In ${L}, the #1 names were ${h.esc(nm(topF[0]))} (${h.fmt(topF[1])} babies) and ${h.esc(nm(topM[0]))} (${h.fmt(topM[1])} babies), as recorded by SSA. Pick a year to see its leaders.` : 'Pick a year to see its #1 names.'}</p>
<script type="application/json" id="st-n1">${yearData(model, t, ty)}</script>
</section>
<section class="sec"><h2 class="ser h2">Top 10, ${L}</h2>
<div class="g2 st-pair">${topCard(model, h, t.latestTop.F, 'F', L)}${topCard(model, h, t.latestTop.M, 'M', L)}</div></section>
<section class="sec"><div class="g12 st-start">
<div class="card s7 st-yel"><div class="st-kick">Popular here, not nationally</div>${distinctHtml}</div>
${lrHtml}
</div></section>
<section class="sec"><h2 class="ser h2">#1 names since ${y0}</h2>
<p class="lede">Since ${y0}, the data records ${h.fmt(allF + allM)} babies born ${h.esc(inWhere)}: ${h.fmt(allF)} girls and ${h.fmt(allM)} boys, as recorded by SSA.</p>
<div class="g2 st-pair st-start">${runCard(model, h, t.number1.F, 'F')}${runCard(model, h, t.number1.M, 'M')}</div>
${sepNote(y0)}
</section>
${PICK_JS}`;
    out.push({
      path: `territory/${t.slug}/index.html`, url, lastmod, sitemap: true,
      html: h.layout({
        title: `Popular baby names in ${isPR ? 'Puerto Rico' : 'Guam, USVI, American Samoa & N. Mariana Islands'} (${L}) | NameSince`,
        description: `Top baby names ${inWhere} in ${L}${topF && topM ? `: ${nm(topF[0])} and ${nm(topM[0])}` : ''}. Territory data since ${y0}, published separately by SSA.`,
        head: PCSS, canonical: url, body, bodyClass: 'pg-state',
      }),
    });
  }

  const y0 = Math.min(...recs.map((t) => t.years[0]));
  const tiles = recs.map((t, i) => {
    const a = t.latestTop.F[0], b = t.latestTop.M[0];
    return `<a class="tile st-ttile ${i % 2 ? 'st-sunbg' : 'st-pinkbg'}" href="/territory/${t.slug}/"><span class="st-kick">${h.esc(short(t))}</span><span class="st-tn"><span>${moon(30)}<span class="ser">${a ? h.esc(nm(a[0])) : 'None listed'}</span></span><span>${sun(30)}<span class="ser">${b ? h.esc(nm(b[0])) : 'None listed'}</span></span></span><span class="small">#1 girl and boy, ${L} &rarr;</span></a>`;
  }).join('');
  const body = `${sparks()}<section class="sec st-hero">
<div class="chip st-eyebrow">US territories</div>
<h1 class="ser h1">Two files,<br>five places.</h1>
<p class="lede">Top baby names in Puerto Rico and in Guam, the US Virgin Islands, American Samoa and the Northern Mariana Islands, from Social Security card applications. <strong>${SEP}</strong> Data since ${y0}.</p>
</section>
<section class="sec"><div class="g2">${tiles}</div>
${sepNote(y0)}
<p class="st-pick"><a class="pill" href="/state/">Baby names by state &rarr;</a></p></section>`;
  out.push({
    path: 'territory/index.html', url: '/territory/', lastmod, sitemap: true,
    html: h.layout({ title: `Baby names in US territories (${L}) | NameSince`, description: `The #1 baby names in Puerto Rico and the other US territories in ${L}. Territory data since ${y0}, published separately by SSA.`, head: PCSS, canonical: '/territory/', body, bodyClass: 'pg-state' }),
  });
  return out;
}
