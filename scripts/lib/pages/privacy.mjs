// /privacy/: what the site collects (Google Analytics 4), cookies, and choices.
const PCSS = '<link rel="stylesheet" href="/assets/p-quiz.css">';
const UPDATED = 'December 23, 2026';
const PARTNER = 'https://policies.google.com/technologies/partner-sites';
const GPRIV = 'https://policies.google.com/privacy';
const OPTOUT = 'https://tools.google.com/dlpage/gaoptout';

export function render(model, h) {
  const card = (title, inner, id = '') => `<div class="card ab-card"><h2 class="ser ab-h"${id ? ` id="${id}"` : ''}>${title}</h2>${inner}</div>`;
  const body = `<section class="sec ab-hero">
<div class="eyebrow">Privacy</div>
<h1 class="ser h1">Privacy and cookies</h1>
<p class="lede">NameSince has no accounts, no sign-up and no ads. We use Google Analytics to count visits so we know which pages people use. This page says what that means.</p>
<p class="body">Last updated ${UPDATED}.</p>
</section>
<section class="sec"><div class="g12 ab-grid">
<div class="s7 ab-col">
${card('Google Analytics', `<p class="body">This site uses Google Analytics 4, a service from Google LLC. It uses cookies and similar technology to measure how the site is used. Google collects:</p>
<ul class="ab-src">
<li class="body">the pages you view and how long you stay,</li>
<li class="body">the site or search that sent you here,</li>
<li class="body">your device type, browser, operating system and screen size,</li>
<li class="body">your approximate location (country, region and city), worked out from your IP address. Google Analytics 4 does not log or store IP addresses.</li>
</ul>
<p class="body">We never send your name, email address or any other personal information to Google Analytics. Names you search for or look at on NameSince are baby names from public SSA data, not information about you.</p>
<p class="body">We use the reports only in total (for example, how many people opened a page). We do not sell the data and we do not use it for ads. Google keeps the data for the period set in our Analytics account, at most 14 months.</p>
<p class="body">Read <a href="${PARTNER}" rel="noopener">how Google uses information from sites that use its services</a> and <a href="${GPRIV}" rel="noopener">Google's privacy policy</a>.</p>`, 'analytics')}
${card('Cookies', `<p class="body">Google Analytics sets these first-party cookies in your browser:</p>
<ul class="ab-src">
<li class="body"><strong>_ga</strong>: tells one visitor from another, kept for up to 2 years.</li>
<li class="body"><strong>_ga_&lt;ID&gt;</strong>: keeps track of your visit, kept for up to 2 years.</li>
</ul>
<p class="body">NameSince also saves a few settings in your browser's local storage, which never leave your device: <strong>ns_theme</strong> (the look you picked), <strong>ns_curve</strong> and <strong>ns_mk</strong> (the names and year you picked on the home page), and <strong>ns_consent</strong> (your cookie choice, if you were asked).</p>`, 'cookies')}
</div>
<div class="s5 ab-col">
<div class="card ab-card ab-side ab-yel">
<h2 class="ser ab-h ab-hs" id="choices">Your choices</h2>
<p class="body">In the European Economic Area, the UK and Switzerland, Google Analytics cookies are off until you choose Accept in the cookie notice. If you choose Decline, no analytics cookies are set.</p>
<p class="body">Anywhere, you can block or delete cookies in your browser settings, or install the <a href="${OPTOUT}" rel="noopener">Google Analytics opt-out browser add-on</a>.</p>
<p class="body"><button type="button" class="btn" id="ns-consent-reset">Change my cookie choice</button></p>
</div>
<div class="card ab-card ab-side ab-pink">
<h2 class="ser ab-h ab-hs">Children</h2>
<p class="body">NameSince is a site about baby names, made for adults. We do not knowingly collect information from children.</p>
</div>
<div class="card ab-card ab-side">
<h2 class="ser ab-h ab-hs">Who runs this site</h2>
<p class="body">Independent site. Not affiliated with the Social Security Administration. Data: SSA baby names from Social Security card applications. See <a href="/about/">about the data</a>.</p>
<p class="body">If this policy changes, the date at the top of this page changes too.</p>
<p class="body" id="contact">Questions? email <a class="ft-contact" href="mailto:hello@namesince.com?subject=Hello%20from%20NameSince" translate="no">hello@namesince.com</a>. NameSince is made by Artivico Lab.</p>
</div>
</div>
</div></section>`;
  return [{
    path: 'privacy/index.html', url: '/privacy/', lastmod: '2026-12-23', sitemap: true,
    html: h.layout({
      title: 'Privacy and cookies | NameSince',
      description: 'NameSince has no accounts and no ads. It uses Google Analytics 4 to count visits. What is collected, which cookies are set, and how to opt out.',
      head: PCSS, canonical: '/privacy/', body,
    }),
  }];
}
