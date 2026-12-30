// Shared HTML helpers and page layout for NameSince. Zero dependencies.
// API (see CONTRACT.md): layout, esc, fmt, plural, nameLink, nameHref, yearLink, stateLink, SEX, setSiteInfo, SITE.

export const SITE = 'https://namesince.com';
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
// Version shown in the header watermark: package.json major + number of commits, so every deploy bumps it (v2.11, v2.12 ...).
const SITE_VERSION = (() => {
  let major = '2';
  try { major = String(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version || '2').split('.')[0]; } catch {}
  try { const n = execSync('git rev-list --count HEAD', { cwd: new URL('../..', import.meta.url), stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); if (/^\d+$/.test(n)) return `${major}.${n}`; } catch {}
  return major;
})();
export const SEX = { F: 'girls', M: 'boys' };
// §13 age pages exist only when the life table file does (scripts/lib/pages/ages.mjs renders nothing without it).
const HAS_AGES = existsSync(new URL('../../data/raw/lifetables/as120-table7-lx.csv', import.meta.url));

let siteInfo = { latestYear: null, dataDate: null };
/** Build calls this once after loading the model so the footer can say "Data through {latestYear}". */
export function setSiteInfo({ latestYear, dataDate } = {}) {
  siteInfo = { latestYear: latestYear ?? null, dataDate: dataDate ?? null };
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

export function fmt(n) {
  if (n == null || Number.isNaN(n)) return '';
  return Math.round(n).toLocaleString('en-US');
}

/** Olivia -> Olivias, James -> Jameses, Max -> Maxes, Fitch -> Fitches. */
export function plural(name) {
  const s = String(name);
  return /(s|x|z|ch|sh)$/i.test(s) ? s + 'es' : s + 's';
}

function displayName(model, slug) {
  const rec = model && model.names && model.names.get(slug);
  if (rec) return rec.name;
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

/** URL for a name: its page if it has one, else the home search fallback. */
export function nameHref(model, slug) {
  if (model && model.pageSlugs && model.pageSlugs.has(slug)) return `/name/${slug}/`;
  return `/?q=${encodeURIComponent(displayName(model, slug))}#search`;
}

/** <a> to a name. Optional text overrides the display name. */
export function nameLink(model, slug, text) {
  return `<a href="${esc(nameHref(model, slug))}">${esc(text ?? displayName(model, slug))}</a>`;
}

export function yearLink(y, text) {
  return `<a href="/year/${y}/">${esc(text ?? y)}</a>`;
}

/** rec = StateRec ({ slug, name }) */
export function stateLink(rec, text) {
  return `<a href="/state/${esc(rec.slug)}/">${esc(text ?? rec.name)}</a>`;
}


// ---------- Brand art (inline SVG, palette from the sun and moon painting) ----------
const MARK = '';
const BRAND = `${MARK}<span>Name<span>Since</span></span>`;
const SEARCH_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const SPARK_PATH = 'M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z';
const spark = (style, size) => `<svg class="spark-deco" aria-hidden="true" focusable="false" style="${style}" width="${size}" height="${size}" viewBox="0 0 34 34"><path d="${SPARK_PATH}"/></svg>`;
const SPARKS = '';

const NAV = [
  ['/#search', 'Search'],
  ['/year/', 'Years'],
  ['/state/', 'States'],
  ['/rising/', 'Rising'],
  ['/rare/', 'Rare'],
  ['/generator/', 'Generator'],
  ['/quiz/', 'Quiz'],
  ['/about/', 'About'],
];
// Simple line icons for the phone menu drawer (stroke only, 24px grid).
const ICONS = {
  Search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  Years: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  States: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  Rising: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  Rare: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 18 3-18"/>',
  Generator: '<path d="M12 3l2.5 6 6 .5-4.5 4 1.5 6-5.5-3.5L6.5 19.5 8 13.5 3.5 9.5l6-.5z"/>',
  Quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  About: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
};
const APP_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/></svg>';
// Install control (PWA). Visible by default; CSS hides it in an installed app, app.js picks prompt or steps sheet.
const getApp = (cls, label) => `<button type="button" class="${cls}" data-get-app aria-haspopup="dialog" aria-expanded="false" aria-controls="ns-app-sheet">${APP_ICO}<span>${label}</span></button>`;
const MENU_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const CLOSE_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

// Theme switch (Colorful / Normal). The visible state is CSS on <html data-theme>, so it is right before app.js runs;
// app.js keeps aria-pressed in step and stores the choice in localStorage.ns_theme.
const TH_COLOR = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8" fill="#F6C945"/><path d="M10 2a8 8 0 0 1 8 8h-8z" fill="#F7BFD6"/><path d="M18 10a8 8 0 0 1-8 8v-8z" fill="#7FC19A"/><path d="M10 18a8 8 0 0 1-8-8h8z" fill="#F39A2B"/><circle cx="10" cy="10" r="8" fill="none" stroke="#1E1E1E" stroke-width="1.6"/></svg>';
const TH_PLAIN = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8" fill="#fff" stroke="#1E1E1E" stroke-width="1.6"/><path d="M10 2a8 8 0 0 1 0 16z" fill="#1E1E1E"/></svg>';
function themeSwitch(cls) {
  return `<div class="theme-sw ${cls}" role="group" aria-label="Color theme"><button type="button" data-theme-set="colorful" aria-pressed="false">${TH_COLOR}<span class="th-l">Colorful</span></button><button type="button" data-theme-set="normal" aria-pressed="true">${TH_PLAIN}<span class="th-l">Normal</span></button></div>`;
}
const THEME_JS = "(function(){var d=document.documentElement,t='normal';try{if(localStorage.getItem('ns_theme')==='colorful')t='colorful'}catch(e){}d.setAttribute('data-theme',t);var m=document.getElementById('ns-tc');if(m)m.setAttribute('content',t==='colorful'?'#7DA3E8':'#F7F5F0')})();";

// Prev / next edge buttons (phones and small tablets). Order = NAV, wrapping at the ends.
// Each path belongs to one section; a section's own index steps to the neighbouring sections,
// a page inside a section steps back to that section's index and forward to the next section,
// except year, turning and state pages, which step through their own list.
const STEP_SECTIONS = [
  ['/#search', 'Search'], ['/year/', 'Years'], ['/state/', 'States'], ['/rising/', 'Rising'],
  ['/rare/', 'Rare'], ['/generator/', 'Generator'], ['/quiz/', 'Quiz'], ['/about/', 'About'],
];
const STATE_NAMES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'];
const STATE_SHORT = { 'District of Columbia': 'DC' };
const stateSlug = (n) => n.toLowerCase().replace(/[^a-z]+/g, '-');
const FIRST_YEAR = 1880;
function stepSection(path) {
  if (/^\/(year|turning)\//.test(path)) return 1;
  if (/^\/(state|territory)\//.test(path)) return 2;
  if (/^\/(rising|boys-vs-girls)\//.test(path)) return 3;
  if (path.startsWith('/rare/')) return 4;
  if (path.startsWith('/generator/')) return 5;
  if (path.startsWith('/quiz/')) return 6;
  if (/^\/(about|privacy)\//.test(path)) return 7;
  return 0; // home, name pages, anything else: the Search section
}
function pageSteps(path) {
  const n = STEP_SECTIONS.length;
  const i = stepSection(path);
  const sec = (k) => { const [href, label] = STEP_SECTIONS[(k + n) % n]; return { href, label }; };
  const own = sec(i), next = sec(i + 1);
  const isIndex = path === '/' || path === own.href;
  if (isIndex) return [sec(i - 1), next];
  const L = siteInfo.latestYear;
  let m = path.match(/^\/year\/(\d{4})\/$/);
  if (m) {
    const y = +m[1];
    return [y > FIRST_YEAR ? { href: `/year/${y - 1}/`, label: String(y - 1), aria: `Year ${y - 1}` } : own,
      L && y < L ? { href: `/year/${y + 1}/`, label: String(y + 1), aria: `Year ${y + 1}` } : next];
  }
  m = path.match(/^\/turning\/(\d{1,3})\/$/);
  if (m) {
    const t = +m[1];
    const tl = (v) => ({ href: `/turning/${v}/`, label: `Turning ${v}` });
    return [t > 1 ? tl(t - 1) : { href: '/turning/', label: 'Turning' }, t < 100 ? tl(t + 1) : next];
  }
  m = path.match(/^\/state\/([a-z-]+)\/$/);
  const si = m ? STATE_NAMES.findIndex((s) => stateSlug(s) === m[1]) : -1;
  if (si !== -1) {
    const st = (k) => ({ href: `/state/${stateSlug(STATE_NAMES[k])}/`, label: STATE_SHORT[STATE_NAMES[k]] || STATE_NAMES[k], aria: STATE_NAMES[k] });
    return [si > 0 ? st(si - 1) : own, si < STATE_NAMES.length - 1 ? st(si + 1) : next];
  }
  return [own, next];
}
const CHEV_L = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>';
const CHEV_R = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>';
function stepNav(path) {
  const [p, n] = pageSteps(path);
  const a = (s, cls, word, ico) => `<a class="pn ${cls}" href="${esc(s.href)}" aria-label="${word} page: ${esc(s.aria || s.label)}">${cls === 'pn-prev' ? ico : ''}<span class="pn-t">${esc(s.label)}</span>${cls === 'pn-next' ? ico : ''}</a>`;
  return `<nav class="pn-nav" aria-label="Previous and next page">${a(p, 'pn-prev', 'Previous', CHEV_L)}${a(n, 'pn-next', 'Next', CHEV_R)}</nav>`;
}

function isCurrent(href, path) {
  if (href === '/#search') return path === '/';
  return path.startsWith(href) || (href === '/state/' && path.startsWith('/territory/'));
}

// Footer scene: the sun (flame hair) chasing the moon across the sky, with the mint and black swirl between them.
const FT_SPARKS = [['8%', '14%', 26, ''], ['31%', '6%', 18, ' d2'], ['69%', '84%', 22, ' d3'], ['93%', '18%', 20, ' d2'], ['52%', '90%', 16, ''], ['86%', '74%', 14, ' d3']]
  .map(([l, t, s, d]) => `<svg class="ft-spark ft-twinkle${d}" style="left:${l};top:${t}" width="${s}" height="${s}" viewBox="0 0 34 34" aria-hidden="true" focusable="false"><path d="${SPARK_PATH}"/></svg>`).join('');
const MINI_SUN = '';

function footerHtml() {
  const L = siteInfo.latestYear;
  const years = L ? [...new Set([L, L - 1, 2000, 1990, 1980, 1960, 1940, 1920, 1880])].filter((y) => y >= 1880 && y <= L) : [];
  const yearPills = years.map((y) => `<a class="pill${y === L ? ' on' : ''}" href="/year/${y}/">${y}</a>`).join('');
  const col = (cls, title, links) => `<nav class="ft-col ${cls}" aria-label="${title}"><h2>${title}</h2><ul>${links.map(([u, t]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul></nav>`;
  const through = L ? `<p class="ft-through">Data through ${esc(L)}.</p>` : '';
  return `<footer class="site-foot">
<div class="ft-sky">
<div class="ft-scene">
<div class="ft-say"><span class="ft-calm-mark">${MINI_SUN}</span><p>Every name has a <em>since</em>.</p></div>
</div>
</div>
<div class="ft-card">
<div class="ft-top">
<div class="ft-brand"><a class="brand" href="/" aria-label="NameSince home">${BRAND}</a><p class="ft-tag">How many babies got each name, year by year, since 1880. Straight from SSA baby name records.</p><a class="pill dark" href="/#search">${SEARCH_ICO.replace('<svg', '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"')}Search any name</a></div>
${col('c1', 'Explore', [['/#search', 'Search names'], ['/year/', 'Names by year'], ['/state/', 'Names by state'], ['/territory/', 'Territories'], ['/rising/', 'Rising and falling'], ['/rare/', 'Rare names'], ...(HAS_AGES ? [['/oldest-names/', 'Oldest names'], ['/youngest-names/', 'Youngest names']] : []), ['/boys-vs-girls/', 'Boys vs girls']])}
${col('c2', 'Play', [['/generator/', 'Name generator'], ['/quiz/', 'Guess the decade'], ['/age-quiz/', 'Guess the age'], ['/turning/', 'Names turning 1 to 100'], ['/turning/30/', 'Turning 30'], ['/turning/40/', 'Turning 40'], ['/turning/50/', 'Turning 50']])}
${col('c3', 'About', [['/about/', 'About the data'], ['/about/#counts', 'How counts work'], [L ? `/year/${L}/` : '/year/', L ? `Newest data: ${L}` : 'Newest data'], ['/privacy/', 'Privacy']]).replace('</ul>', `<li class="ft-app-li">${getApp('ft-app', 'Get the app')}</li></ul>`)}
</div>
${years.length ? `<div class="ft-years"><span>Jump to a year</span>${yearPills}<a class="pill dark ft-top-link" href="#top"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>Back to top</a></div>` : ''}
<div class="ft-legal">${MINI_SUN}<div>
<p>Independent site. Not affiliated with the Social Security Administration. Data: SSA baby names from Social Security card applications.</p>
<p>Names given to fewer than 5 babies in a year are not included by SSA.</p>
${through}
<p class="ft-keys">Tip: use the Left and Right arrow keys to move between pages.</p>
<p><a class="ft-privacy" href="/privacy/">Privacy</a></p>
</div></div>
<div class="ft-theme"><span>Look of the site</span>${themeSwitch('sw-foot')}</div>
<p class="ft-sign"><span>NameSince counts babies, as recorded by SSA. No name meanings, just the numbers.</span><span class="ft-made"><svg class="ft-bottle" viewBox="0 0 24 32" aria-hidden="true" focusable="false"><path class="fb-nip" d="M10 2.5h4l1 4h-6z"/><rect class="fb-ring" x="7.5" y="6.5" width="9" height="3.5" rx="1.2"/><clipPath id="fb-clip"><path d="M8 10h8c1.7 0 3 1.3 3 3v14c0 1.7-1.3 3-3 3H8c-1.7 0-3-1.3-3-3V13c0-1.7 1.3-3 3-3z"/></clipPath><g clip-path="url(#fb-clip)"><rect class="fb-air" x="3" y="9" width="18" height="24"/><rect class="fb-milk" x="3" y="17" width="18" height="16"/></g><path class="fb-body" d="M8 10h8c1.7 0 3 1.3 3 3v14c0 1.7-1.3 3-3 3H8c-1.7 0-3-1.3-3-3V13c0-1.7 1.3-3 3-3z"/><path class="fb-tick" d="M5 16h3M5 20h3M5 24h3"/></svg><span>Made by <strong>Artivico Lab</strong></span><span aria-hidden="true">&middot;</span><a class="ft-contact" href="mailto:hello@namesince.com?subject=Hello%20from%20NameSince" translate="no">hello@namesince.com</a></span></p>
</div>
</footer>`;
}

function canonicalUrl(c) {
  if (!c) return SITE + '/';
  if (/^https?:\/\//.test(c)) return c;
  return SITE + (c.startsWith('/') ? c : '/' + c);
}

// Consent Mode v2 defaults: must run before gtag.js loads. EEA (30) + GB + CH: analytics denied until Accept;
// elsewhere analytics granted by default. No ads on this site, so ad signals are denied everywhere.
const CONSENT_REGIONS = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'];
const CONSENT_JS = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:${JSON.stringify(CONSENT_REGIONS).replace(/"/g, "'")},wait_for_update:500});
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
(function(){try{var c=localStorage.getItem('ns_consent');if(c==='granted')gtag('consent','update',{analytics_storage:'granted'});else if(c==='denied')gtag('consent','update',{analytics_storage:'denied'});}catch(e){}})();`;

const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,500,100,1;0,9..144,700,100,1;0,9..144,900,100,1;1,9..144,500,100,1&amp;family=Inter:wght@400;500;600;700&amp;display=swap">';

/**
 * Full page. canonical is a path ('/name/olivia/') or absolute URL.
 * scripts: extra asset paths ('/assets/search.js'), added as deferred scripts after /assets/app.js.
 * head: extra raw HTML for <head> (JSON-LD, page CSS links). bodyClass: class on <body>.
 * Pages put <section class="sec"> blocks in body; layout wraps them in <main id="main">.
 */
// Owner switch for GA4 (see CLAUDE.md "Owner switch (GA4)"): opening any page with ?owner-gradi-7429 sets localStorage
// owner-gradi-7429=1 and gtag.js is never loaded again in this browser; ?owner-gradi-7429=off removes it (and the older
// ns_owner key). GA also loads only on namesince.com and www.namesince.com, unless localStorage ga-local=1 (browser tests).
// The flag is read here, before gtag.js is requested (the tag is added by this script instead of a static tag).
const OWNER_GA_JS = "(function(){var skip=false,local=false;try{var k='owner-gradi-7429',ls=window.localStorage,m=/[?&]owner-gradi-7429(?:=([^&#]*))?(?:&|$)/.exec(location.search);if(m){if(m[1]==='off'){ls.removeItem(k);ls.removeItem('ns_owner');}else ls.setItem(k,'1');}skip=ls.getItem(k)==='1'||ls.getItem('ns_owner')==='1';local=ls.getItem('ga-local')==='1';}catch(e){}if(skip)return;if(!/^(www\\.)?namesince\\.com$/.test(location.hostname)&&!local)return;var g=document.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=GTM-KPMGBDTW';document.head.appendChild(g);})();";

export function layout({ title, description = '', canonical = '/', body = '', head = '', bodyClass = '', scripts = [] }) {
  const url = canonicalUrl(canonical);
  const path = url.slice(SITE.length) || '/';
  const t = esc(title);
  const d = esc(description);
  const nav = NAV.map(([href, label]) => `<a class="nav" href="${href}"${isCurrent(href, path) && href !== '/#search' ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const drawerLinks = NAV.map(([href, label]) => {
    const on = href === '/#search' ? path === '/' : isCurrent(href, path);
    return `<li><a class="dw-link" href="${href}"${on ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[label]}</svg><span>${label}</span></a></li>`;
  }).join('');
  const all = ['/assets/app.js', ...scripts.filter((s) => s !== '/assets/app.js')];
  const scriptTags = [...new Set(all)].map((s) => `<script src="${esc(s)}" defer></script>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en" data-theme="normal">
<head>
<script>
${CONSENT_JS}
</script>
<!-- Google tag (gtag.js) -->
<script>${OWNER_GA_JS}</script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
</script>
<meta charset="utf-8">
<meta name="theme-color" content="#F7F5F0" id="ns-tc">
<script>${THEME_JS}</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:site_name" content="NameSince">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${t}">
<meta name="twitter:description" content="${d}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/assets/icons/favicon-96.png" sizes="96x96" type="image/png">
<link rel="manifest" href="/assets/manifest.webmanifest">
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="NameSince">
${FONTS}
<link rel="stylesheet" href="/assets/style.css">
${head}
</head>
<body id="top"${bodyClass ? ` class="${esc(bodyClass)}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<div class="sparks" aria-hidden="true">${SPARKS}</div>
<header class="site-head">
<div class="head-in">
${SITE_VERSION ? `<span class="head-wm" aria-hidden="true"><span class="head-ver">v${esc(SITE_VERSION)}</span></span>` : ''}
<a class="brand" href="/" aria-label="NameSince home">${BRAND}</a>
<nav class="head-nav" aria-label="Main">${nav}</nav>
<form class="head-search" action="/" method="get" role="search">
<label class="sr-only" for="hq">Search any name</label>
<input id="hq" name="q" type="search" placeholder="Any name..." autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="search">
<button type="submit" aria-label="Search">${SEARCH_ICO}</button>
</form>
${themeSwitch('sw-head')}
${getApp('head-app', 'Get app')}
<a class="head-sbtn" href="/#search" aria-label="Search names" aria-expanded="false">${SEARCH_ICO}</a>
</div>
</header>
<main id="main">
${body}
</main>
${stepNav(path)}
${footerHtml()}
<button type="button" class="sidetab" aria-expanded="false" aria-controls="ns-drawer">${MENU_ICO}<span>Menu</span></button>
<div class="dw" id="ns-drawer" role="dialog" aria-modal="true" aria-labelledby="dw-title" hidden>
<div class="dw-back" data-dw-close></div>
<div class="dw-panel">
<div class="dw-head"><p class="dw-title" id="dw-title">Menu</p><button type="button" class="dw-x" data-dw-close aria-label="Close menu">${CLOSE_ICO}</button></div>
<nav aria-label="Menu"><ul class="dw-list">${drawerLinks}</ul></nav>
${getApp('dw-link dw-app', 'Get the app')}
<div class="dw-theme"><span>Look of the site</span>${themeSwitch('sw-drawer')}</div>
<button type="button" class="dw-close" data-dw-close>${CLOSE_ICO}<span>Close</span></button>
</div>
</div>
<div class="app-sheet" id="ns-app-sheet" role="dialog" aria-labelledby="as-title" hidden>
<div class="as-head"><p class="as-title" id="as-title">Get the NameSince app</p><button type="button" class="as-x" data-as-close aria-label="Close">${CLOSE_ICO}</button></div>
<p class="as-lead">Add NameSince to your home screen. It opens like an app, no app store needed.</p>
<ol class="as-steps"></ol>
<button type="button" class="as-ok" data-as-close>Got it</button>
</div>
${scriptTags}
</body>
</html>
`;
}

/** /offline/: shown by the service worker when a page is not cached and the network is down. noindex, not in the sitemap. */
export function offlinePage() {
  const body = `<section class="sec hero-sec">
<div class="eyebrow">Offline</div>
<h1 class="ser h1">No connection right now.</h1>
<p class="lede">This page is not saved on your device yet. Pages you opened before still work. Connect to the internet and try again.</p>
<p style="margin-top:22px"><a class="pill dark" href="/">Go to the home page</a></p>
</section>`;
  return layout({ title: 'Offline | NameSince', description: 'You are offline. Connect to the internet to look up more baby names.', canonical: '/offline/', head: '<meta name="robots" content="noindex">', body });
}
