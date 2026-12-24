// State pages: /state/ index (map + A to Z) and /state/<slug>/ (50 states + DC). Needs model.states.
// Shared pieces (sun, moon, list cards, runs, year picker) are exported for territory.mjs.
import { stateMapSection } from '../statemap.mjs';

export const SCSS = '<link rel="stylesheet" href="/assets/p-statemap.css"><link rel="stylesheet" href="/assets/p-state.css">';
const PCSS = '<link rel="stylesheet" href="/assets/p-state.css">';

export const sun = (s = 36) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="#F39A2B" stroke="#1E1E1E" stroke-width="2.5"/><g stroke="#E84B3A" stroke-width="3" stroke-linecap="round"><path d="M18 1v4M18 31v4M1 18h4M31 18h4"/></g><circle cx="14.5" cy="16.5" r="1.6" fill="#1E1E1E"/><circle cx="21.5" cy="16.5" r="1.6" fill="#1E1E1E"/><path d="M15 22q3 2 6 0" stroke="#1E1E1E" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
export const moon = (s = 36) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 36 36"><path d="M24 4a14 14 0 1 0 8 26A11 11 0 1 1 24 4z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="2.5" stroke-linejoin="round"/><circle cx="21" cy="17" r="1.6" fill="#1E1E1E"/><path d="M20 23q3 2 6 0" stroke="#D8482F" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const SPARK = (cls) => `<svg class="st-spark ${cls}" aria-hidden="true" viewBox="0 0 34 34"><path d="M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z"/></svg>`;
export const sparks = () => SPARK('sp1') + SPARK('sp2') + SPARK('sp3');

export function runs(list) {
  // list: [{year, slug, count}] in year order -> [{slug, from, to}]
  const out = [];
  for (const e of list) {
    if (!e || !e.slug) continue;
    const last = out[out.length - 1];
    if (last && last.slug === e.slug && last.to === e.year - 1) last.to = e.year;
    else out.push({ slug: e.slug, from: e.year, to: e.year });
  }
  return out;
}

export const span = (r) => (r.from === r.to ? `${r.from}` : `${r.from} to ${r.to}`);

/** Ranked rows: whole-row links with rank, name, a bar (wide only) and the count. max = the #1 count. */
export function rankRows(model, h, rows, sex, start = 0, max = rows.length ? rows[0][1] : 1) {
  return rows.map(([slug, c], i) => `<a class="row" href="${h.esc(h.nameHref(model, slug))}"><span class="rk">${start + i + 1}</span><span class="ser name st-nm">${h.esc(model.names.get(slug)?.name || slug)}</span><span class="bar hidew st-bar"><span class="${sex === 'F' ? 'st-g' : 'st-b'}" style="width:${Math.max(4, Math.round((c / max) * 100))}%"></span></span><span class="st-ct">${h.fmt(c)}</span></a>`).join('');
}

/** Top 25 of one sex: first 10 shown, 11 to 25 behind a details toggle. */
export function topCard(model, h, top, sex, L) {
  const head = `<div class="st-lh">${sex === 'F' ? moon() : sun()}${sex === 'F' ? 'Girls' : 'Boys'}</div>`;
  const rows = top.slice(0, 25);
  if (!rows.length) return `<div class="card st-card">${head}<p class="small st-ink2">No names reached SSA's 5-baby minimum in ${L}.</p></div>`;
  const max = rows[0][1];
  const more = rows.length > 10 ? `<details class="st-more"><summary class="pill">Show 11 to ${rows.length}</summary><div class="st-rows">${rankRows(model, h, rows.slice(10), sex, 10, max)}</div></details>` : '';
  return `<div class="card st-card">${head}<div class="small st-ink2">Babies born in ${L}, as recorded by SSA</div><div class="st-rows">${rankRows(model, h, rows.slice(0, 10), sex, 0, max)}</div>${more}</div>`;
}

/** #1 names over time for one sex, as a card of run rows. */
export function runCard(model, h, list, sex) {
  const rs = runs(list);
  const items = rs.slice().reverse().map((r) => `<a class="row" href="${h.esc(h.nameHref(model, r.slug))}"><span class="ser st-rn">${h.esc(model.names.get(r.slug)?.name || r.slug)}</span><span class="st-ry">${span(r)}</span></a>`).join('');
  return `<div class="card st-card"><div class="st-lh">${sex === 'F' ? moon(30) : sun(30)}#1 ${sex === 'F' ? 'girls' : 'boys'}' names, newest first</div><div class="st-rows">${items}</div></div>`;
}

/** Longest #1 run across both sexes. */
export function longestRun(rec) {
  let best = null;
  for (const sex of ['F', 'M']) for (const r of runs(rec.number1[sex])) {
    if (!best || r.to - r.from > best.to - best.from) best = { ...r, sex };
  }
  return best;
}

/** Year picker data: { first, F: [[name,count]|0...], M: [...] } indexed by year - first. */
export function yearData(model, rec, years) {
  const first = years[0];
  const nm = (s) => model.names.get(s)?.name || s.charAt(0).toUpperCase() + s.slice(1);
  const d = { first, F: years.map(() => 0), M: years.map(() => 0) };
  for (const sex of ['F', 'M']) for (const e of rec.number1[sex]) d[sex][e.year - first] = [nm(e.slug), e.count];
  return JSON.stringify(d).replace(/</g, '\\u003c');
}

// Tiny inline script: state select navigates, year select fills the #1 line. ?y=YEAR preselects.
export const PICK_JS = `<script>(function(){var d=JSON.parse(document.getElementById('st-n1').textContent),ys=document.getElementById('st-year'),ss=document.getElementById('st-pick'),o=document.getElementById('st-out'),where=o.getAttribute('data-where');
function show(){var y=+ys.value,i=y-d.first,f=d.F[i],m=d.M[i],t;if(f&&m)t='In '+y+', the #1 names '+where+' were '+f[0]+' ('+f[1].toLocaleString('en-US')+' babies) and '+m[0]+' ('+m[1].toLocaleString('en-US')+' babies), as recorded by SSA.';else t='No #1 names recorded '+where+' in '+y+'.';o.textContent=t;}
var q=+(new URLSearchParams(location.search).get('y')||0);if(q&&ys.querySelector('option[value="'+q+'"]')){ys.value=q;show();}
ys.addEventListener('change',function(){show();try{var u=new URL(location.href);u.searchParams.set('y',ys.value);history.replaceState(null,'',u)}catch(e){}});
if(ss)ss.addEventListener('change',function(){location.href=ss.value+(ys.value?'?y='+ys.value:'');});})();</script>`;

export function yearOptions(years, sel) {
  return years.slice().reverse().map((y) => `<option value="${y}"${y === sel ? ' selected' : ''}>${y}</option>`).join('');
}

export function render(model, h) {
  if (!model.states) return [];
  const out = [];
  const lastmod = model.dataDate;
  const L = model.latestYear;
  const sy = model.stateYears;
  const si = sy.length - 1;
  const li = L - model.firstYear;
  const recs = [...model.states.values()].sort((a, b) => a.name.localeCompare(b.name));
  const nm = (s) => model.names.get(s)?.name || s;
  const natTop = { F: model.ranked.F[li][0], M: model.ranked.M[li][0] };
  const natRank = (slug, sex) => model.names.get(slug)?.rank?.[sex]?.[li] || 0;
  const SEXW = { F: 'girls', M: 'boys' };
  const stateOpts = (cur) => recs.map((s) => `<option value="/state/${s.slug}/"${s === cur ? ' selected' : ''}>${h.esc(s.name)}</option>`).join('');
  const terr = model.territories ? [...model.territories.values()] : [];

  for (const st of recs) {
    const f = st.totals.F[si], m = st.totals.M[si];
    const topF = st.latestTop.F[0], topM = st.latestTop.M[0];
    let allF = 0, allM = 0;
    for (let k = 0; k < sy.length; k++) { allF += st.totals.F[k]; allM += st.totals.M[k]; }
    const S = h.esc(st.name);

    // Lede comparison with the national #1, built from real ranks.
    const cmp = [];
    for (const [sex, top] of [['F', topF], ['M', topM]]) {
      if (!top) continue;
      if (top[0] === natTop[sex]) cmp.push(`${nm(top[0])} is also the #1 ${SEXW[sex]}' name nationally`);
      else {
        const r = natRank(top[0], sex);
        cmp.push(`${nm(top[0])} leads ${SEXW[sex]} here while ${nm(natTop[sex])} leads the country${r ? `; ${nm(top[0])} is #${r} nationally` : ''}`);
      }
    }
    const lede = `${h.fmt(f + m)} babies born in ${S} in ${L} are in SSA's state file: ${h.fmt(f)} girls and ${h.fmt(m)} boys, as recorded by SSA.${cmp.length ? ' ' + h.esc(cmp.join('. ')) + '.' : ''}`;
    const h1 = topF && topM
      ? `${S} names its babies <span class="st-pk">${h.esc(nm(topF[0]))}</span> and <span class="st-yl">${h.esc(nm(topM[0]))}</span>.`
      : `Baby names in ${S}`;

    const url = `/state/${st.slug}/`;
    const shareText = topF ? `There were ${h.fmt(topF[1])} ${h.plural(nm(topF[0]))} born in ${st.name} in ${L}.` : '';
    const where = `in ${st.name}`;

    const distinct = (st.distinct || []).slice(0, 12);
    const distinctHtml = distinct.length
      ? `<div class="st-pills">${distinct.map((d) => `<a class="pill" href="${h.esc(h.nameHref(model, d.slug))}"><span class="st-dot ${d.sex === 'F' ? 'st-g' : 'st-b'}" aria-hidden="true"></span>${h.esc(nm(d.slug))} <span class="st-x">${d.ratio.toFixed(1)}&times;</span><span class="sr-only"> times more common, ${SEXW[d.sex]}</span></a>`).join('')}</div><p class="small st-ink2">Times more common among ${S} ${L} babies of that sex than nationally. Only names given to at least 25 babies in the state.</p>`
      : `<p class="body">No name stands out strongly here compared with the whole country.</p>`;

    const lr = longestRun(st);
    const lrHtml = lr ? `<div class="card s5 st-fact"><div class="ser st-big">${h.esc(nm(lr.slug))} ${lr.to === L ? `has led ${S} ${SEXW[lr.sex]} since ${lr.from}` : `led ${S} ${SEXW[lr.sex]} until ${lr.to}`}.</div><p class="small st-ink2">The #1 ${SEXW[lr.sex]}' name every year from ${span(lr)}, ${lr.to - lr.from + 1} years in a row: the longest #1 run in this state's data since ${sy[0]}.</p></div>` : '';

    const body = `${sparks()}<section class="sec st-hero">
<div class="chip st-eyebrow"><a href="/state/">States</a>&nbsp;&middot; ${S} &middot; ${L}</div>
<h1 class="ser h1">${h1}</h1>
<p class="lede">${lede}</p>
<div class="st-pick">
<label class="sr-only" for="st-pick">State</label><select id="st-pick" class="sel">${stateOpts(st)}</select>
<label class="sr-only" for="st-year">Year</label><select id="st-year" class="sel">${yearOptions(sy, L)}</select>
<a class="pill" href="/state/">All states &rarr;</a>
${shareText ? `<button class="share-btn pill" type="button" data-share-text="${h.esc(shareText)}" data-share-url="https://namesince.com${url}">Share</button>` : ''}
</div>
<p class="small st-out" id="st-out" data-where="${h.esc(where)}" aria-live="polite">${topF && topM ? `In ${L}, the #1 names in ${S} were ${h.esc(nm(topF[0]))} (${h.fmt(topF[1])} babies) and ${h.esc(nm(topM[0]))} (${h.fmt(topM[1])} babies), as recorded by SSA. Pick a year to see its leaders.` : 'Pick a year to see its #1 names.'}</p>
<script type="application/json" id="st-n1">${yearData(model, st, sy)}</script>
</section>
<section class="sec"><h2 class="ser h2">Top 10 in ${S}</h2>
<div class="g2 st-pair">${topCard(model, h, st.latestTop.F, 'F', L)}${topCard(model, h, st.latestTop.M, 'M', L)}</div></section>
<section class="sec"><div class="g12 st-start">
<div class="card s7 st-yel"><div class="st-kick">Popular in ${S}, not nationally</div>${distinctHtml}</div>
${lrHtml}
</div></section>
<section class="sec"><h2 class="ser h2">#1 names since ${sy[0]}</h2>
<p class="lede">Since ${sy[0]}, SSA's state file records ${h.fmt(allF + allM)} babies born in ${S}: ${h.fmt(allF)} girls and ${h.fmt(allM)} boys, as recorded by SSA. Here is every name that reached #1.</p>
<div class="g2 st-pair st-start">${runCard(model, h, st.number1.F, 'F')}${runCard(model, h, st.number1.M, 'M')}</div>
<p class="small st-note">State data starts in ${sy[0]}. In state files, names given to fewer than 5 babies in a year in that state are not included by SSA.</p>
</section>
${PICK_JS}`;
    out.push({
      path: `state/${st.slug}/index.html`, url, lastmod, sitemap: true,
      html: h.layout({
        title: `Popular baby names in ${st.name} (${L}) | NameSince`,
        description: `Top baby names in ${st.name} in ${L}${topF && topM ? `: ${nm(topF[0])} and ${nm(topM[0])}` : ''}. Names more popular here than nationally and the state's #1 names since ${sy[0]}.`,
        head: PCSS, canonical: url, body, bodyClass: 'pg-state',
      }),
    });
  }

  // ---- Index ----
  const rows = recs.map((st) => {
    const a = st.latestTop.F[0], b = st.latestTop.M[0];
    return `<a class="row st-az" href="/state/${st.slug}/"><span class="ser st-azs">${h.esc(st.name)}</span><span class="st-azn"><span class="st-dot st-g" aria-hidden="true"></span><span class="ser">${a ? h.esc(nm(a[0])) : ''}</span><span class="sr-only"> (girls)</span></span><span class="st-azn"><span class="st-dot st-b" aria-hidden="true"></span><span class="ser">${b ? h.esc(nm(b[0])) : ''}</span><span class="sr-only"> (boys)</span></span><span class="hidew st-arr" aria-hidden="true">&rarr;</span></a>`;
  }).join('');

  // A real "only state where" fact: the state whose #1 pair is shared by the fewest other states.
  const cntF = new Map(), cntM = new Map();
  for (const st of recs) {
    const a = st.latestTop.F[0]?.[0], b = st.latestTop.M[0]?.[0];
    if (a) cntF.set(a, (cntF.get(a) || 0) + 1);
    if (b) cntM.set(b, (cntM.get(b) || 0) + 1);
  }
  let fact = null;
  for (const st of recs) {
    const a = st.latestTop.F[0], b = st.latestTop.M[0];
    if (!a || !b) continue;
    const uniq = (cntF.get(a[0]) === 1) + (cntM.get(b[0]) === 1);
    const score = uniq * 1000 - cntF.get(a[0]) - cntM.get(b[0]);
    if (!fact || score > fact.score) fact = { st, a, b, uniq, score };
  }
  const pairCount = fact ? recs.filter((s) => s.latestTop.F[0]?.[0] === fact.a[0] && s.latestTop.M[0]?.[0] === fact.b[0]).length : 0;
  const factHtml = fact && pairCount === 1 ? `<div class="card st-pinkc"><div class="ser st-big2">${h.esc(fact.st.name)}</div><p class="body">is the only state where <strong>${h.esc(nm(fact.a[0]))}</strong> and <strong>${h.esc(nm(fact.b[0]))}</strong> both lead in ${L}${fact.uniq ? `, and ${[cntF.get(fact.a[0]) === 1 ? nm(fact.a[0]) : '', cntM.get(fact.b[0]) === 1 ? nm(fact.b[0]) : ''].filter(Boolean).join(' and ')} ${fact.uniq === 2 ? 'are' : 'is'} #1 nowhere else` : ''}. ${h.esc(nm(fact.a[0]))} had ${h.fmt(fact.a[1])} babies there and ${h.esc(nm(fact.b[0]))} had ${h.fmt(fact.b[1])}: in small states a few dozen babies can change the #1.</p></div>` : '';

  const terrHtml = terr.length ? `<div class="card st-side"><div class="st-kick st-mutk">Territories</div><div class="st-pills">${terr.map((t) => `<a class="pill" href="/territory/${t.slug}/">${h.esc(t.code === 'PR' ? 'Puerto Rico' : 'Guam, USVI, American Samoa, N. Mariana Is.')}</a>`).join('')}<a class="pill" href="/territory/">All territories &rarr;</a></div><p class="small st-ink2">SSA publishes territory data separately; these babies are not in the national totals. Same under-5 rule.</p></div>` : '';

  const mapHtml = stateMapSection(model, h, { title: 'The map, by name' });
  const body = `${sparks()}<section class="sec st-hero">
<div class="chip st-eyebrow">Baby names by state</div>
<h1 class="ser h1">Fifty-one<br>little countries.</h1>
<p class="lede">The #1 girl and boy name in every state and D.C. for ${L}, from SSA state files (from ${sy[0]}).${terr.length ? ' Territories are listed separately.' : ''}</p>
</section>
${mapHtml}
<section class="sec"><div class="g2 st-start">
<div class="card st-card"><div class="st-lh">${moon(30)}${sun(30)} A to Z &middot; #1 girl and boy, ${L}</div><div class="st-rows">${rows}</div></div>
<div class="st-col">
<div class="card st-yel st-side"><div class="st-kick">Pick a state</div><h2 class="ser st-h2c">What did your state name its babies?</h2>
<form class="st-form" id="st-form" action="/state/" method="get"><label class="sr-only" for="st-s">State</label><select id="st-s" class="sel">${stateOpts(null)}</select><label class="sr-only" for="st-y">Year</label><select id="st-y" class="sel">${yearOptions(sy, L)}</select><button type="submit" class="btn">Open</button></form></div>
${terrHtml}
${factHtml}
</div></div></section>
<script>(function(){var f=document.getElementById('st-form');f.addEventListener('submit',function(e){e.preventDefault();var y=document.getElementById('st-y').value;location.href=document.getElementById('st-s').value+(y!=='${L}'?'?y='+y:'');});})();</script>`;
  out.push({
    path: 'state/index.html', url: '/state/', lastmod, sitemap: true,
    html: h.layout({ title: `Baby names by state (${L}) | NameSince`, description: `The #1 baby names in every US state and DC in ${L}, plus each state's top names and local favorites.`, head: SCSS, canonical: '/state/', body, bodyClass: 'pg-state' }),
  });
  return out;
}
