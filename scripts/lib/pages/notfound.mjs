// 404.html (served by Cloudflare Pages for missing paths).
export function render(model, h) {
  const L = model.latestYear, li = L - model.firstYear;
  const moon = '<svg class="nf-moon" viewBox="0 0 36 36" aria-hidden="true" focusable="false"><path d="M24 4a14 14 0 1 0 8 26A11 11 0 1 1 24 4z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="2.5" stroke-linejoin="round"/><path d="M19 17q2-1.6 4 0" fill="none" stroke="#1E1E1E" stroke-width="1.8" stroke-linecap="round"/><path d="M20 23q3 2 6 0" stroke="#D8482F" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  const links = [
    ['/year/', 'Baby names by year'],
    ...(model.states ? [['/state/', 'Baby names by state']] : []),
    ['/rising/', 'Rising and falling names'],
    ['/rare/', 'Rare names'],
    ['/generator/', 'Name generator'],
    ['/turning/', 'Names turning 1 to 100'],
    ['/quiz/', 'Guess the decade quiz'],
    ['/about/', 'About the data'],
  ];
  const body = `<section class="sec hero-sec nf">
<div class="eyebrow">Error 404</div>
<h1 class="ser h1">Lost in<br>the sky.${moon}</h1>
<p class="lede">That page does not exist. Try searching for a name: every name in the SSA data since ${model.firstYear} can be found.</p>
<div class="card nf-card" id="search">
<form class="nf-form" action="/" method="get" role="search">
<label class="sr-only" for="nf-q">Search any first name</label>
<input class="fld" id="nf-q" name="q" type="search" placeholder="Olivia, Liam, Dorothy..." autocomplete="off" autocapitalize="words" spellcheck="false" required>
<button class="btn" type="submit">Search</button>
</form>
<p class="small nf-top">Top names of ${L}: ${h.nameLink(model, model.ranked.F[li][0])} and ${h.nameLink(model, model.ranked.M[li][0])}.</p>
</div>
</section>
<section class="sec">
<h2 class="ser h2">Or explore</h2>
<div class="nf-links">${links.map(([u, t]) => `<a class="pill" href="${u}">${t}</a>`).join('')}</div>
</section>`;
  return [{
    path: '404.html', url: '/404.html', lastmod: model.dataDate, sitemap: false,
    html: h.layout({ title: 'Page not found | NameSince', description: 'This page does not exist. Search any US baby name since 1880.', canonical: '/404.html', head: '<meta name="robots" content="noindex">\n<link rel="stylesheet" href="/assets/pages.css">', body, scripts: ['/assets/search.js'] }),
  }];
}
