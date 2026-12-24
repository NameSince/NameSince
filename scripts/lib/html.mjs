// Shared HTML helpers and page layout for NameSince. Zero dependencies.
// API (see CONTRACT.md): layout, esc, fmt, plural, nameLink, nameHref, yearLink, stateLink, SEX, setSiteInfo, SITE.

export const SITE = 'https://namesince.com';
export const SEX = { F: 'girls', M: 'boys' };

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
const MARK = '<svg class="brand-mark" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="9" fill="#F39A2B"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M15 1v4M15 25v4M1 15h4M25 15h4M5 5l3 3M22 22l3 3M5 25l3-3M22 8l3-3"/></g></svg>';
const BRAND = `${MARK}<span>Name<span>Since</span></span>`;
const SEARCH_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const SPARK_PATH = 'M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z';
const spark = (style, size) => `<svg class="spark-deco" aria-hidden="true" focusable="false" style="${style}" width="${size}" height="${size}" viewBox="0 0 34 34"><path d="${SPARK_PATH}"/></svg>`;
const SPARKS = spark('top:150px;right:46%', 34) + spark('top:560px;right:24px', 26) + spark('top:1180px;left:12px', 22) + spark('top:1900px;right:18px', 30);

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
const ICONS = {
  Search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  Years: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  Rising: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  Generator: '<path d="M12 3l2.5 6 6 .5-4.5 4 1.5 6-5.5-3.5L6.5 19.5 8 13.5 3.5 9.5l6-.5z"/>',
  About: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
};
const TABS = [['/#search', 'Search', ['/']], ['/year/', 'Years', ['/year/', '/turning/']], ['/rising/', 'Rising', ['/rising/', '/rare/']], ['/generator/', 'Generator', ['/generator/']], ['/about/', 'About', ['/about/']]];

// Theme switch (Colorful / Normal). The visible state is CSS on <html data-theme>, so it is right before app.js runs;
// app.js keeps aria-pressed in step and stores the choice in localStorage.ns_theme.
const TH_COLOR = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8" fill="#F6C945"/><path d="M10 2a8 8 0 0 1 8 8h-8z" fill="#F7BFD6"/><path d="M18 10a8 8 0 0 1-8 8v-8z" fill="#7FC19A"/><path d="M10 18a8 8 0 0 1-8-8h8z" fill="#F39A2B"/><circle cx="10" cy="10" r="8" fill="none" stroke="#1E1E1E" stroke-width="1.6"/></svg>';
const TH_PLAIN = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8" fill="#fff" stroke="#1E1E1E" stroke-width="1.6"/><path d="M10 2a8 8 0 0 1 0 16z" fill="#1E1E1E"/></svg>';
function themeSwitch(cls) {
  return `<div class="theme-sw ${cls}" role="group" aria-label="Color theme"><button type="button" data-theme-set="colorful" aria-pressed="false">${TH_COLOR}<span class="th-l">Colorful</span></button><button type="button" data-theme-set="normal" aria-pressed="true">${TH_PLAIN}<span class="th-l">Normal</span></button></div>`;
}
const THEME_JS = "(function(){var d=document.documentElement,t='normal';try{if(localStorage.getItem('ns_theme')==='colorful')t='colorful'}catch(e){}d.setAttribute('data-theme',t);var m=document.getElementById('ns-tc');if(m)m.setAttribute('content',t==='colorful'?'#7DA3E8':'#F7F5F0')})();";

function isCurrent(href, path) {
  if (href === '/#search') return path === '/';
  return path.startsWith(href) || (href === '/state/' && path.startsWith('/territory/'));
}

// Footer scene: the sun (flame hair) chasing the moon across the sky, with the mint and black swirl between them.
const FT_SUN = `<svg class="ft-sun ft-bob" viewBox="0 0 300 230" aria-hidden="true" focusable="false">
<path d="M70 168C42 120 64 52 128 50C164 22 214 10 268 4C238 30 222 46 212 62C246 52 276 58 300 56C272 82 248 96 228 110C254 114 278 126 296 142C262 152 232 160 204 172C192 206 150 222 114 212C86 204 74 190 70 168Z" fill="#F6C945" stroke="#1E1E1E" stroke-width="3" stroke-linejoin="round"/>
<path d="M92 158C80 118 98 76 140 70C170 46 204 34 238 28C218 48 206 62 198 76C222 72 246 76 264 76C240 94 220 106 204 116C224 122 242 130 256 140C230 146 206 152 186 160C176 182 146 194 120 188C104 184 96 172 92 158Z" fill="#F39A2B"/>
<path d="M150 72C178 60 204 50 226 44M168 96C196 90 222 90 244 92M176 122C204 124 226 130 240 136M170 150C192 160 208 166 222 168" fill="none" stroke="#E84B3A" stroke-width="9" stroke-linecap="round"/>
<circle cx="122" cy="138" r="52" fill="#F5A26F" stroke="#1E1E1E" stroke-width="3"/>
<path d="M92 120q10-5 20 0M134 120q10-5 20 0" fill="none" stroke="#1E1E1E" stroke-width="3" stroke-linecap="round"/>
<path d="M92 131q10-8 20 0q-10 8-20 0Z" fill="#fff" stroke="#1E1E1E" stroke-width="2"/><circle cx="105" cy="131" r="4" fill="#2F8A4C"/>
<path d="M134 131q10-8 20 0q-10 8-20 0Z" fill="#fff" stroke="#1E1E1E" stroke-width="2"/><circle cx="147" cy="131" r="4" fill="#2F8A4C"/>
<path d="M122 128l-7 22h13Z" fill="#1E1E1E"/>
<circle cx="96" cy="152" r="8" fill="#F7BFD6"/><circle cx="150" cy="152" r="8" fill="#F7BFD6"/>
<path d="M112 166q10 6 20 0q-10 4-20 0Z" fill="#D8482F" stroke="#D8482F" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
const FT_MOON = `<svg class="ft-moon ft-bob2" viewBox="0 0 180 230" aria-hidden="true" focusable="false">
<path d="M72 12A102 102 0 0 1 72 218A50 103 0 0 0 72 12Z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="3" stroke-linejoin="round"/>
<path d="M126 92q9 7 18 0" fill="none" stroke="#1E1E1E" stroke-width="3" stroke-linecap="round"/>
<path d="M126 92q9 -6 18 0" fill="#B7B2F0"/>
<circle cx="146" cy="120" r="9" fill="#F28DA8"/>
<path d="M118 150q6 3 11 0q-5 5-11 0Z" fill="#D8482F" stroke="#D8482F" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
const FT_SWIRL = `<svg class="ft-swirl" viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true" focusable="false">
<path d="M0 132C150 58 300 36 480 66C650 94 800 26 975 50C1000 80 1000 128 980 152C820 128 700 206 500 196C320 186 160 214 0 202Z" fill="#7FC19A" stroke="#1E1E1E" stroke-width="3" vector-effect="non-scaling-stroke"/>
<path d="M30 156C180 84 330 74 500 94C660 110 800 64 970 86C912 124 866 160 766 172C622 188 522 162 382 178C252 192 136 206 30 156Z" fill="#1E1E1E"/>
<ellipse cx="830" cy="44" rx="56" ry="13" fill="#1E1E1E"/>
<circle cx="300" cy="120" r="3" fill="#F7BFD6"/><circle cx="640" cy="112" r="2.5" fill="#FFF7E6"/><circle cx="455" cy="166" r="2.5" fill="#F7BFD6"/><circle cx="760" cy="150" r="3" fill="#FFF7E6"/><circle cx="210" cy="158" r="2.5" fill="#FFF7E6"/>
</svg>`;
const FT_SPARKS = [['8%', '14%', 26, ''], ['31%', '6%', 18, ' d2'], ['69%', '84%', 22, ' d3'], ['93%', '18%', 20, ' d2'], ['52%', '90%', 16, ''], ['86%', '74%', 14, ' d3']]
  .map(([l, t, s, d]) => `<svg class="ft-spark ft-twinkle${d}" style="left:${l};top:${t}" width="${s}" height="${s}" viewBox="0 0 34 34" aria-hidden="true" focusable="false"><path d="${SPARK_PATH}"/></svg>`).join('');
const FT_CLOUDS = '<span class="ft-cloud" style="left:38%;top:80%"></span><span class="ft-cloud sm" style="left:58%;top:12%"></span><span class="ft-cloud sm" style="left:16%;top:86%"></span>';
const MINI_SUN = '<svg viewBox="0 0 36 36" aria-hidden="true" focusable="false"><circle cx="18" cy="18" r="11" fill="#F39A2B" stroke="#1E1E1E" stroke-width="2.5"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M18 1v4M18 31v4M1 18h4M31 18h4"/></g><circle cx="14.5" cy="16.5" r="1.6" fill="#1E1E1E"/><circle cx="21.5" cy="16.5" r="1.6" fill="#1E1E1E"/><path d="M15 22q3 2 6 0" stroke="#1E1E1E" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

function footerHtml() {
  const L = siteInfo.latestYear;
  const years = L ? [...new Set([L, L - 1, 2000, 1990, 1980, 1960, 1940, 1920, 1880])].filter((y) => y >= 1880 && y <= L) : [];
  const yearPills = years.map((y) => `<a class="pill${y === L ? ' on' : ''}" href="/year/${y}/">${y}</a>`).join('');
  const col = (cls, title, links) => `<nav class="ft-col ${cls}" aria-label="${title}"><h2>${title}</h2><ul>${links.map(([u, t]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul></nav>`;
  const through = L ? `<p class="ft-through">Data through ${esc(L)}.</p>` : '';
  return `<footer class="site-foot">
<div class="ft-sky">
<div class="ft-scene">
${FT_SWIRL}${FT_SUN}${FT_MOON}${FT_SPARKS}${FT_CLOUDS}
<div class="ft-say"><span class="ft-calm-mark">${MINI_SUN}</span><p>Every name has a <em>since</em>.</p></div>
</div>
</div>
<div class="ft-card">
<div class="ft-top">
<div class="ft-brand"><a class="brand" href="/" aria-label="NameSince home">${BRAND}</a><p class="ft-tag">How many babies got each name, year by year, since 1880. Straight from SSA baby name records.</p><a class="pill dark" href="/#search">${SEARCH_ICO.replace('<svg', '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"')}Search any name</a></div>
${col('c1', 'Explore', [['/#search', 'Search names'], ['/year/', 'Names by year'], ['/state/', 'Names by state'], ['/territory/', 'Territories'], ['/rising/', 'Rising and falling'], ['/rare/', 'Rare names']])}
${col('c2', 'Play', [['/generator/', 'Name generator'], ['/quiz/', 'Guess the decade'], ['/turning/', 'Names turning 1 to 100'], ['/turning/30/', 'Turning 30'], ['/turning/40/', 'Turning 40'], ['/turning/50/', 'Turning 50']])}
${col('c3', 'About', [['/about/', 'About the data'], ['/about/#counts', 'How counts work'], [L ? `/year/${L}/` : '/year/', L ? `Newest data: ${L}` : 'Newest data']])}
</div>
${years.length ? `<div class="ft-years"><span>Jump to a year</span>${yearPills}<a class="pill dark ft-top-link" href="#top"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>Back to top</a></div>` : ''}
<div class="ft-legal">${MINI_SUN}<div>
<p>Independent site. Not affiliated with the Social Security Administration. Data: SSA baby names from Social Security card applications.</p>
<p>Names given to fewer than 5 babies in a year are not included by SSA.</p>
${through}
</div></div>
<div class="ft-theme"><span>Look of the site</span>${themeSwitch('sw-foot')}</div>
<p class="ft-sign"><span>NameSince counts babies, as recorded by SSA. No name meanings, just the numbers.</span><span>namesince.com</span></p>
</div>
</footer>`;
}

function canonicalUrl(c) {
  if (!c) return SITE + '/';
  if (/^https?:\/\//.test(c)) return c;
  return SITE + (c.startsWith('/') ? c : '/' + c);
}

const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,500,100,1;0,9..144,700,100,1;0,9..144,900,100,1;1,9..144,500,100,1&amp;family=Inter:wght@400;500;600;700&amp;display=swap">';

/**
 * Full page. canonical is a path ('/name/olivia/') or absolute URL.
 * scripts: extra asset paths ('/assets/search.js'), added as deferred scripts after /assets/app.js.
 * head: extra raw HTML for <head> (JSON-LD, page CSS links). bodyClass: class on <body>.
 * Pages put <section class="sec"> blocks in body; layout wraps them in <main id="main">.
 */
export function layout({ title, description = '', canonical = '/', body = '', head = '', bodyClass = '', scripts = [] }) {
  const url = canonicalUrl(canonical);
  const path = url.slice(SITE.length) || '/';
  const t = esc(title);
  const d = esc(description);
  const nav = NAV.map(([href, label]) => `<a class="nav" href="${href}"${isCurrent(href, path) && href !== '/#search' ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const tabs = TABS.map(([href, label, act]) => {
    const on = act.some((a) => (a === '/' ? path === '/' : path.startsWith(a)));
    return `<a class="tab" href="${href}"${on ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[label]}</svg>${label}</a>`;
  }).join('');
  const all = ['/assets/app.js', ...scripts.filter((s) => s !== '/assets/app.js')];
  const scriptTags = [...new Set(all)].map((s) => `<script src="${esc(s)}" defer></script>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en" data-theme="normal">
<head>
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
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
${FONTS}
<link rel="stylesheet" href="/assets/style.css">
<!-- GA4 placeholder: add gtag.js here (no personal info, §8). -->
${head}
</head>
<body id="top"${bodyClass ? ` class="${esc(bodyClass)}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<div class="sparks" aria-hidden="true">${SPARKS}</div>
<header class="site-head">
<div class="head-in">
<a class="brand" href="/" aria-label="NameSince home">${BRAND}</a>
<nav class="head-nav" aria-label="Main">${nav}</nav>
<form class="head-search" action="/" method="get" role="search">
<label class="sr-only" for="hq">Search any name</label>
<input id="hq" name="q" type="search" placeholder="Any name..." autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="search">
<button type="submit" aria-label="Search">${SEARCH_ICO}</button>
</form>
${themeSwitch('sw-head')}
<a class="head-sbtn" href="/#search" aria-label="Search names" aria-expanded="false">${SEARCH_ICO}</a>
</div>
</header>
<main id="main">
${body}
</main>
${footerHtml()}
<nav class="tabbar" aria-label="Tabs">${tabs}</nav>
${scriptTags}
</body>
</html>
`;
}
