// /oldest-names/ and /youngest-names/ (blueprint §13): names whose living holders are oldest or youngest today, estimated.
// Ages per sex: each name's girls and boys (as recorded by SSA) are aged separately with that sex's cohort life table,
// so a name given to both sexes can appear in both lists with its own ages. Off when no name has rec.alive.
import { loadLifeTables, survival, aboutCount, ALIVE_NOTE } from '../alive.mjs';

const HEAD = '<link rel="stylesheet" href="/assets/p-rising.css"><link rel="stylesheet" href="/assets/p-ages.css">';
export const AGE_MIN = 10000; // estimated alive with the name for that sex
const TOP = 100;
const SHOW = 25;

// -> { F: [{slug, n, avg, median}], M: [...] } for names with at least AGE_MIN estimated alive for that sex
export function ageStats(model, lt) {
  const { firstYear, Y } = model, ref = model.aliveRef;
  const surv = {};
  for (const s of ['F', 'M']) {
    surv[s] = new Float64Array(Y);
    for (let i = 0; i < Y; i++) surv[s][i] = survival(lt, s, firstYear + i, ref - (firstYear + i));
  }
  const out = { F: [], M: [] };
  for (const rec of model.names.values()) {
    for (const s of ['F', 'M']) {
      const arr = rec[s];
      if (!arr || (rec.alive?.[s] ?? 0) < AGE_MIN) continue;
      let n = 0, sum = 0;
      const by = new Float64Array(Y);
      for (let i = 0; i < Y; i++) if (arr[i]) { const v = arr[i] * surv[s][i]; by[i] = v; n += v; sum += v * (ref - (firstYear + i)); }
      if (n < AGE_MIN) continue;
      let acc = 0, median = 0;
      for (let i = 0; i < Y; i++) { acc += by[i]; if (acc >= n / 2) { median = ref - (firstYear + i); break; } }
      out[s].push({ slug: rec.slug, n, avg: sum / n, median });
    }
  }
  return out;
}

export function render(model, h) {
  if (![...model.names.values()].some((r) => r.alive)) return [];
  const lt = loadLifeTables();
  if (!lt) return [];
  const stats = ageStats(model, lt);
  const ref = model.aliveRef, L = model.latestYear;
  const nm = (s) => model.names.get(s)?.name || s;
  const SEXW = { F: 'girls', M: 'boys' };
  const MARK = { F: '#F7BFD6', M: '#F39A2B' };
  const dot = (s) => `<span aria-hidden="true" class="ag-dot" style="background:${MARK[s]}"></span>`;
  const yrs = (x) => `${x.toFixed(1)}`;

  const page = (kind) => {
    const old = kind === 'oldest';
    const url = old ? '/oldest-names/' : '/youngest-names/';
    const other = old ? ['/youngest-names/', 'youngest names'] : ['/oldest-names/', 'oldest names'];
    const order = (a, b) => (old ? b.median - a.median || b.avg - a.avg : a.median - b.median || a.avg - b.avg) || a.slug.localeCompare(b.slug);
    const lists = {};
    for (const s of ['F', 'M']) lists[s] = { all: stats[s].length, top: [...stats[s]].sort(order).slice(0, TOP) };

    const rowsHtml = (items) => items.length <= SHOW + 2
      ? items.join('')
      : `${items.slice(0, SHOW).join('')}<details class="lc-more"><summary class="pill">Show all ${items.length}</summary>${items.slice(SHOW).join('')}</details>`;
    const card = (s) => {
      const x = lists[s];
      const head = `<div class="lc-cols" aria-hidden="true"><span class="rk"></span><span class="lc-nm">Name</span><span class="lc-c">Median age</span><span class="lc-c">Average age</span><span class="lc-c ag-n">Estimated alive</span></div>`;
      const items = x.top.map((r, i) => {
        const name = h.esc(nm(r.slug));
        const label = `${name}: estimated median age ${r.median}, average age ${yrs(r.avg)}, about ${aboutCount(r.n)} estimated alive`;
        const inner = `<span class="rk">${i + 1}</span><span class="lc-nm"><span class="ser name">${name}</span></span><span class="lc-c">${r.median}</span><span class="lc-c">${yrs(r.avg)}</span><span class="lc-c ag-n">${aboutCount(r.n)}</span>`;
        return model.pageSlugs.has(r.slug)
          ? `<a class="row" href="${h.esc(h.nameHref(model, r.slug))}" aria-label="${label}">${inner}</a>`
          : `<div class="row" role="group" aria-label="${label}">${inner}</div>`;
      });
      return `<div class="card lc"><h3 class="lc-h">${dot(s)}${SEXW[s][0].toUpperCase() + SEXW[s].slice(1)} (as recorded by SSA)</h3><p class="small lc-note">${h.fmt(x.all)} names have at least ${h.fmt(AGE_MIN)} estimated ${SEXW[s]} alive; showing the ${Math.min(TOP, x.all)} ${old ? 'oldest' : 'youngest'} by median age.</p>${head}<div class="lc-rows">${items.length ? rowsHtml(items) : '<p class="small">None.</p>'}</div></div>`;
    };

    const f1 = lists.F.top[0], m1 = lists.M.top[0];
    const lead = f1 && m1
      ? ` Among girls the ${old ? 'oldest' : 'youngest'} is ${h.esc(nm(f1.slug))} (estimated median age ${f1.median}); among boys it is ${h.esc(nm(m1.slug))} (${m1.median}).`
      : '';
    const h1 = old ? 'Names that are <span class="pr-y">oldest</span> today.' : 'Names that are <span class="pr-y">youngest</span> today.';
    const crumbs = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://namesince.com/"},{"@type":"ListItem","position":2,"name":${JSON.stringify(old ? 'Oldest names' : 'Youngest names')},"item":"https://namesince.com${url}"}]}</script>`;
    const body = `<section class="sec pr-hero">
<div class="eyebrow">${old ? 'Oldest' : 'Youngest'} names · estimated for ${ref}</div>
<h1 class="ser h1">${h1}</h1>
<p class="lede">These are the names whose people are ${old ? 'oldest' : 'youngest'} on average today, estimated from SSA baby names and SSA cohort life tables.${lead} Every number on this page is an estimate.</p>
<div class="card pr-facts"><p><strong>How this is estimated.</strong> For each year since ${model.firstYear}, we take the babies given a name (from Social Security card applications) and multiply by the share of babies born that year who are expected to still be alive in ${ref}, from the SSA cohort life tables in Actuarial Study 120 (Table 7). The median age is the age at which half of the estimated living people with the name are older and half younger. Girls and boys are counted separately, as recorded by SSA, so a name given to both can appear in both lists. Only names with at least ${h.fmt(AGE_MIN)} estimated alive for that sex are ranked.</p>
<p>Limits: early years are low because many people born before 1937 never applied for a card, babies born after ${L} are not in the data yet, and names given to fewer than 5 babies in a year are not included by SSA. See also the <a href="${other[0]}">${other[1]}</a>.</p></div>
</section>
<section class="sec">
<div class="g2 pr-pair">${card('F')}${card('M')}</div>
<p class="small pr-foot">${h.esc(ALIVE_NOTE)} Spelling variants are counted separately.</p>
</section>`;
    const title = old
      ? 'Oldest names: names whose people are oldest today (estimated) | NameSince'
      : 'Youngest names: names whose people are youngest today (estimated) | NameSince';
    const description = old
      ? `The names with the highest estimated median age of the people who have them in ${ref}, girls and boys, from SSA baby names and cohort life tables.`
      : `The names with the lowest estimated median age of the people who have them in ${ref}, girls and boys, from SSA baby names and cohort life tables.`;
    return {
      path: `${url.slice(1)}index.html`, url, lastmod: model.dataDate, sitemap: true,
      html: h.layout({ title, description, head: HEAD + crumbs, canonical: url, body }),
    };
  };
  return [page('oldest'), page('youngest')];
}
