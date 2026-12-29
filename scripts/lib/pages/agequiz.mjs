// /age-quiz/: guess the median age from the name (blueprint §13). Off (no page) without alive estimates.
// Rounds are drawn in the browser from /data/age-quiz.json (src/assets/age-quiz.js); see agePool() in json.mjs.
import { ALIVE_NOTE, aboutCount } from '../alive.mjs';
import { agePool } from '../json.mjs';

const HEAD = '<link rel="stylesheet" href="/assets/p-quiz.css">\n<link rel="stylesheet" href="/assets/age-quiz.css">';
export const ROUNDS = 10;

export function render(model, h) {
  const age = agePool(model);
  if (!age || age.pool.length < ROUNDS * 2) return [];
  const { esc, fmt } = h, ref = model.aliveRef;
  const about = n => aboutCount(n);
  const ex = age.examples.map(([name, slug, med, n]) => `<li class="aq-ex-li"><a href="${h.nameHref(model, slug)}">${esc(name)}</a><span class="aq-ex-age">median age about ${med}, estimated</span><span class="small aq-ex-n">About ${about(n)} people named ${esc(name)} are estimated to be alive in the US.</span></li>`).join('\n');
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: h.SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Guess the age from the name', item: h.SITE + '/age-quiz/' }] };
  const body = `<section class="sec qz-hero">
<div class="eyebrow">Age quiz</div>
<h1 class="ser h1">Guess the <span class="qz-yel">age</span><br>from the name.</h1>
<p class="lede">${ROUNDS} names. For each one, guess the median age of the people in the US who have it today, as estimated from SSA baby names and SSA life tables.</p>
</section>
<section class="sec">
<div class="card qz-card" id="age-quiz" data-rounds="${ROUNDS}" data-ref="${ref}">
<div class="quiz-stage"><p class="body">Loading the quiz...</p></div>
<noscript><p class="body">This quiz needs JavaScript. Below are a few names with their estimated median ages, and every name page shows the babies born each year since ${model.firstYear}.</p></noscript>
</div>
<div class="g2 qz-below">
<div class="card qz-info">
<h2 class="ser qz-h">How it works</h2>
<p class="body">For each name we take the babies born each year (from Social Security card applications) and estimate how many are still alive in ${ref} using SSA cohort life tables. Half of those people are estimated to be younger than the median age, half older.</p>
<p class="body">Pick one of four ages. The closest choice is the right one. Names that were popular long ago tend to have older people today, but a name that came back can mix young and old.</p>
</div>
<div class="card qz-info qz-scorecard">
<h2 class="ser qz-h">Score so far</h2>
<div class="ser qz-score"><span id="aq-score">0</span><span class="qz-of">/<span id="aq-total">${ROUNDS}</span></span></div>
<p class="small">Also try <a href="/quiz/">Guess the decade</a>.</p>
</div>
</div>
<div class="card qz-info aq-examples">
<h2 class="ser qz-h">A few examples</h2>
<ul class="aq-ex">
${ex}
</ul>
</div>
<p class="small aq-foot">${esc(ALIVE_NOTE)} Ages are counted from the birth year to ${ref}. Names given to fewer than 5 babies in a year are not included by SSA, and spellings are counted separately. Only names with about ${fmt(20000)} or more people estimated alive are in the quiz.</p>
</section>`;
  return [{
    path: 'age-quiz/index.html', url: '/age-quiz/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({
      title: 'Guess the age from the name: quiz | NameSince',
      description: `${ROUNDS} names, one question each: what is the median age of people with that name today? Estimated from SSA baby names since ${model.firstYear} and SSA life tables.`,
      head: `${HEAD}\n<script type="application/ld+json">${JSON.stringify(crumbs).replace(/</g, '\\u003c')}</script>`,
      canonical: '/age-quiz/', body, scripts: ['/assets/age-quiz.js'],
    }),
  }];
}
