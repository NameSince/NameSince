// /about/: where the data comes from and how to read it.
import { ALIVE_NOTE } from '../alive.mjs';
const PCSS = '<link rel="stylesheet" href="/assets/p-quiz.css">';
const DOTS = ['#F6C945', '#F7BFD6', '#7FC19A', '#F39A2B'];

export function render(model, h) {
  const F = model.firstYear, L = model.latestYear;
  const SSA = 'https://www.ssa.gov/oact/babynames/';
  const LIM = 'https://www.ssa.gov/oact/babynames/limits.html';
  const bullets = [
    ['Counts are Social Security card applications, not all births.', 'A baby is counted when a Social Security card is applied for. Many people born before 1937 never applied, so counts for early years are low.'],
    ['The under-5 rule.', 'Names given to fewer than 5 babies in a year are not included by SSA, to protect privacy. In the state files the rule applies per state. So the rarest names never appear, and a name can seem to "disappear" in years when fewer than 5 babies got it.'],
    ['Hyphens and spaces are removed.', 'SSA stores Julie-Anne as Julieanne and Mary Ann as Maryann.'],
    ['Spelling variants are not combined.', 'Aiden, Aidan and Ayden are separate names with separate counts. NameSince shows similar spellings next to each other, but never adds them into one total.'],
    ['Sex is as recorded.', 'Boy and girl numbers are as recorded by SSA and are not edited; a small number of rows may be wrong.'],
    ['Junk entries are filtered.', 'The raw data contains placeholder entries such as Unknown, Baby, Infant and Notnamed. NameSince removes them before counting.'],
    ['There is no personal information', 'anywhere in the data: just names, years, sex and counts.'],
  ];
  const list = bullets.map(([a, b], i) => `<li class="ab-item"><span class="ab-dot" style="background:${DOTS[i % 4]}" aria-hidden="true"></span><p class="body"><strong>${a}</strong> ${b}</p></li>`).join('');
  const terr = model.territories
    ? `<p class="body"><strong>Territory data</strong>: Puerto Rico, and Guam, USVI, American Samoa and N. Mariana Islands (combined by SSA), with data since 1998. SSA publishes territory data separately; these babies are not in the national totals. See <a href="/territory/">territories</a>.</p>`
    : '';
  const alive = model.aliveRef && [...model.names.values()].some((r) => r.alive);
  const AS120 = 'https://www.ssa.gov/oact/NOTES/as120/LifeTables_Body.html';
  const lifeSrc = alive
    ? `<p class="body"><strong>Life tables</strong>: the estimates of people alive today use the cohort life tables in SSA Actuarial Study 120 (<a href="${AS120}" rel="noopener">Life Tables for the United States Social Security Area 1900-2100</a>), Table 7: for each birth decade and sex, how many of every 100,000 babies are expected to survive to each age.</p>`
    : '';
  const people = alive
    ? `<p class="body">For the <a href="/oldest-names/">oldest names</a> and <a href="/youngest-names/">youngest names</a>, NameSince estimates how many people with a name are alive in ${model.aliveRef}: each year's babies with the name, times the share of babies born that year expected to survive to ${model.aliveRef} (girls and boys separately, as recorded by SSA). These are estimates, always shown as "about" or "estimated". They do not count immigration, emigration or name changes, and early years are low because many people born before 1937 never applied for a card.</p><p class="note">${h.esc(ALIVE_NOTE)}</p>`
    : '<p class="body">These are counts of babies born in a year, not of people today. NameSince does not estimate how many people with a name are living.</p>';
  const body = `<section class="sec ab-hero">
<div class="eyebrow">About the data</div>
<h1 class="ser h1">Just the <span class="qz-yel">numbers</span>.</h1>
<p class="lede">NameSince shows every US baby name since ${F}, using the free public baby names data from the Social Security Administration (SSA). Here is where it comes from and what it can and cannot tell you.</p>
</section>
<section class="sec"><div class="g12 ab-grid">
<div class="s7 ab-col">
<div class="card ab-card">
<h2 class="ser ab-h">Where the data comes from</h2>
<p class="body">All numbers come from the SSA baby names files at <a href="${SSA}" rel="noopener">ssa.gov/oact/babynames</a>:</p>
<ul class="ab-src">
<li class="body"><a href="${LIM}" rel="noopener"><strong>National data</strong></a>: every name, every year from ${F}, by sex, with the number of babies.</li>
<li class="body"><a href="${LIM}" rel="noopener"><strong>State data</strong></a>: the same for each of the 50 states and DC, from 1910.</li>
</ul>
${terr}
${lifeSrc}
<p class="body">The data currently runs from ${F} through ${L}. SSA updates it once a year, usually around Mother's Day in May, and NameSince is rebuilt each May when the new year comes out.</p>
</div>
<div class="card ab-card">
<h2 class="ser ab-h" id="counts">What the numbers mean</h2>
<ul class="ab-list">${list}</ul>
</div>
</div>
<div class="s5 ab-col">
<div class="card ab-card ab-side ab-yel">
<h2 class="ser ab-h ab-hs">Estimates</h2>
<p class="body">Yearly counts are exact: they say how many babies "were born" with a name in a year, as recorded in Social Security card applications. Birthday numbers for a month or a day are estimates. They spread each year's births evenly (the year's count divided by 12 for a month, or by 365 for a day), and they always say "about".</p>
${people}
</div>
<div class="card ab-card ab-side ab-pink">
<h2 class="ser ab-h ab-hs">No name meanings</h2>
<p class="body">NameSince does not list name meanings or origins, on purpose. They are not in the data, and most of what is published online is copied from site to site without sources. We stick to the numbers.</p>
</div>
<div class="card ab-card ab-side">
<h2 class="ser ab-h ab-hs">Who runs this site</h2>
<p class="body">Independent site. Not affiliated with the Social Security Administration. Data: SSA baby names from Social Security card applications.</p>
<p class="body">NameSince is a free, fast way to read the public data: no sign-up, no accounts, no ads. If you need the official figures, use <a href="${SSA}" rel="noopener">the SSA baby names page</a>.</p>
</div>
</div>
</div></section>`;
  return [{
    path: 'about/index.html', url: '/about/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({
      title: 'About the data | NameSince',
      description: `Where NameSince's baby name data comes from (SSA, ${F} to ${L}), the under-5 rule, spelling variants, sex as recorded and how estimates work.`,
      head: PCSS, canonical: '/about/', body,
    }),
  }];
}
