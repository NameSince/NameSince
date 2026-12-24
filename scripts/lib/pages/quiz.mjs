// /quiz/: guess the decade. Questions are drawn in the browser from /data/quiz.json (src/assets/quiz.js).
const PCSS = '<link rel="stylesheet" href="/assets/p-quiz.css">';

const SUN = '<svg aria-hidden="true" width="140" height="140" viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="#F39A2B" stroke="#1E1E1E" stroke-width="2.5"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M18 1v4M18 31v4M1 18h4M31 18h4"/></g><circle cx="14.5" cy="16.5" r="1.6" fill="#1E1E1E"/><circle cx="21.5" cy="16.5" r="1.6" fill="#1E1E1E"/><path d="M15 22q3 2 6 0" stroke="#1E1E1E" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

export function render(model, h) {
  const F = model.firstYear, L = model.latestYear;
  const body = `<section class="sec qz-hero">
<div class="eyebrow">Decade quiz</div>
<h1 class="ser h1">Guess the<br><span class="qz-yel">decade</span>.</h1>
<p class="lede">Five baby names. For each one, guess the decade it was most popular. Built from ${F} to ${L} SSA baby names data.</p>
</section>
<section class="sec">
<div class="card qz-card" id="quiz" data-first="${F}" data-latest="${L}">
<div class="qz-sun">${SUN}</div>
<div class="quiz-stage"><p class="body">Loading the quiz...</p></div>
<noscript><p class="body">This quiz needs JavaScript. You can still explore every name by year on the <a href="/year/">year pages</a>, or see what is <a href="/rising/">rising now</a>.</p></noscript>
</div>
<div class="g2 qz-below">
<div class="card qz-info">
<h2 class="ser qz-h">How it works</h2>
<p class="body">Each name in the quiz had a clear peak: most of its babies were born in one decade. The answer is the decade with the most babies given that name, from Social Security card applications.</p>
<p class="small">Names given to fewer than 5 babies in a year are not included by SSA.</p>
</div>
<div class="card qz-info qz-scorecard">
<h2 class="ser qz-h">Score so far</h2>
<div class="ser qz-score"><span id="quiz-score">0</span><span class="qz-of">/<span id="quiz-total">5</span></span></div>
<p class="small">Like quizzes? Try more at <a href="https://quizbuffet.com/" rel="noopener">QuizBuffet</a>.</p>
</div>
</div>
</section>`;
  return [{
    path: 'quiz/index.html', url: '/quiz/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({
      title: 'Baby name quiz: guess the decade | NameSince',
      description: `Five baby names, one question each: which decade was it most popular? A quick quiz built from US baby names data since ${F}.`,
      head: PCSS, canonical: '/quiz/', body, scripts: ['/assets/quiz.js'],
    }),
  }];
}
