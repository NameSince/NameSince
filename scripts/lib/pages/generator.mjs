// /generator/: six rule-based name generators (§12). All numbers come from SSA data; no meanings, no origins.
// Browser data (all under data/gen/, built here and returned as pages with sitemap:false):
//   common.json        { first, latest, vintage, combo, states, rareLetters }
//   rare-<a..z>.json   { F: [[name, latestCount, firstYearThatSex, hasPage]], M: [...] }   5..50 babies (that sex) in latest year
//   sib-<yyyy>.json    { F: [[name, peakYear, peakCount, latestCount, hasPage]], M }      names with total >= 2000, by dominant sex,
//                      bucketed by 20-year peak window starting at yyyy (1880, 1900, ... )
// The name blend and the shared list read the existing /data/search/xx.json shards.
const GCSS = '<link rel="stylesheet" href="/assets/generator.css">';
export const SIB_BUCKET = 20;

function peakOf(arr, firstYear) {
  let py = 0, pc = 0;
  if (arr) for (let i = 0; i < arr.length; i++) if (arr[i] > pc) { pc = arr[i]; py = firstYear + i; }
  return [py, pc];
}

export function buildGenData(model) {
  const { names, ranked, pageSlugs, firstYear: FY, latestYear: L } = model;
  const li = L - FY;
  const hp = (slug) => (pageSlugs.has(slug) ? 1 : 0);
  const yi = (y) => y - FY;

  // 1. vintage revival: top 200 (sex) in any year 1880..1930, fewer than 500 (sex) in latest year
  const vintage = { F: [], M: [] };
  for (const sex of ['F', 'M']) {
    const best = new Map(); // slug -> [rank, year]
    for (let y = Math.max(FY, 1880); y <= Math.min(1930, L); y++) {
      const list = ranked[sex][yi(y)] || [];
      for (let r = 0; r < Math.min(200, list.length); r++) {
        const s = list[r];
        if (!best.has(s) || best.get(s)[0] > r + 1) best.set(s, [r + 1, y]);
      }
    }
    for (const [slug, [rank, ry]] of best) {
      const rec = names.get(slug);
      const latest = rec[sex][li] || 0;
      if (latest >= 500) continue;
      const [py, pc] = peakOf(rec[sex], FY);
      vintage[sex].push([rec.name, rank, ry, py, pc, latest, hp(slug)]);
    }
    vintage[sex].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  }

  // 2. first + middle combo pools
  const combo = { first: { F: [], M: [] }, mid: { F: [], M: [] } };
  for (const sex of ['F', 'M']) {
    for (const slug of (ranked[sex][li] || []).slice(0, 300)) {
      const rec = names.get(slug);
      combo.first[sex].push([rec.name, rec[sex][li], hp(slug)]);
    }
    const era = new Map();
    for (let y = Math.max(FY, 1900); y <= Math.min(1950, L); y++) {
      for (const slug of ranked[sex][yi(y)] || []) {
        const c = names.get(slug)[sex][yi(y)];
        if (!c) break;
        era.set(slug, (era.get(slug) || 0) + c);
      }
    }
    const top = [...era].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 200);
    for (const [slug] of top) {
      const rec = names.get(slug);
      const [py, pc] = peakOf(rec[sex], FY);
      combo.mid[sex].push([rec.name, py, pc, rec[sex][li] || 0, hp(slug)]);
    }
  }

  // 4. sibling table, 5. rare
  const rare = {}; // letter -> {F,M}
  const sib = {}; // bucket start -> {F,M}
  for (const rec of names.values()) {
    const letter = rec.slug[0];
    for (const sex of ['F', 'M']) {
      const c = rec[sex] ? rec[sex][li] : 0;
      if (c >= 5 && c <= 50) {
        let f = 0;
        for (let i = 0; i < rec[sex].length; i++) if (rec[sex][i]) { f = FY + i; break; }
        (rare[letter] ||= { F: [], M: [] })[sex].push([rec.name, c, f, hp(rec.slug)]);
      }
    }
    if (rec.total >= 2000) {
      const sex = rec.totalF >= rec.totalM ? 'F' : 'M';
      const [py, pc] = peakOf(rec[sex], FY);
      const b = FY + Math.floor((py - FY) / SIB_BUCKET) * SIB_BUCKET;
      (sib[b] ||= { F: [], M: [] })[sex].push([rec.name, py, pc, rec[sex][li] || 0, hp(rec.slug)]);
    }
  }
  const byCount = (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1);
  for (const k in rare) { rare[k].F.sort(byCount); rare[k].M.sort(byCount); }
  for (const k in sib) { sib[k].F.sort((a, b) => b[2] - a[2]); sib[k].M.sort((a, b) => b[2] - a[2]); }
  const rareLetters = Object.keys(rare).sort().map((k) => [k, rare[k].F.length, rare[k].M.length]);

  // 6. born in my state: top rising names in the state (StateRec.rising: latest vs previous year)
  // that are not in the national top 100 for that sex. Row: [name, sex, count, prevCount, nationalLatest, hasPage].
  let states = null;
  if (model.states) {
    const natTop = { F: new Set((ranked.F[li] || []).slice(0, 100)), M: new Set((ranked.M[li] || []).slice(0, 100)) };
    states = [];
    for (const st of model.states.values()) {
      const list = (st.rising || []).filter((d) => !natTop[d.sex].has(d.slug)).map((d) => {
        const rec = names.get(d.slug);
        return [rec.name, d.sex, d.count, d.prev, rec[d.sex][li] || 0, hp(d.slug)];
      });
      states.push([st.code, st.name, st.slug, list]);
    }
    states.sort((a, b) => (a[1] < b[1] ? -1 : 1));
  }

  return {
    common: { first: FY, latest: L, sibBucket: SIB_BUCKET, sibBuckets: Object.keys(sib).map(Number).sort(), vintage, combo, states, rareLetters },
    rare, sib,
  };
}

const MOON = '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 36 36"><path d="M24 4a14 14 0 1 0 8 26A11 11 0 1 1 24 4z" fill="#F7BFD6" stroke="#1E1E1E" stroke-width="2.5" stroke-linejoin="round"/><circle cx="21" cy="17" r="1.6" fill="#1E1E1E"/><path d="M20 23q3 2 6 0" stroke="#D8482F" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const SPARK = (cls) => `<svg class="gen-spark ${cls}" aria-hidden="true" viewBox="0 0 34 34"><path d="M17 0c1 9 4 14 17 17-13 3-16 8-17 17-1-9-4-14-17-17 13-3 16-8 17-17z"/></svg>`;

export function render(model, h) {
  const L = model.latestYear, FY = model.firstYear;
  const data = buildGenData(model);
  const json = (path, obj) => ({ path, html: JSON.stringify(obj), sitemap: false });
  const files = [json('data/gen/common.json', data.common)];
  for (const k of Object.keys(data.rare)) files.push(json(`data/gen/rare-${k}.json`, data.rare[k]));
  for (const k of Object.keys(data.sib)) files.push(json(`data/gen/sib-${k}.json`, data.sib[k]));

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const vh = (id, text) => `<label class="gen-vh" for="${id}">${text}</label>`;
  const letterSel = (id) => `${vh(id, 'First letter')}<select class="sel" id="${id}" name="letter"><option value="">Any letter</option>${letters.map((l) => `<option value="${l.toLowerCase()}">${l}</option>`).join('')}</select>`;
  const lenSel = (id) => `${vh(id, 'Length')}<select class="sel" id="${id}" name="len"><option value="">Any length</option><option value="2-4">2 to 4 letters</option><option value="5-6">5 to 6 letters</option><option value="7-99">7 or more letters</option></select>`;
  const sexSel = (name, any) => `<fieldset class="seg gen-sex"><legend class="gen-vh">Boy or girl</legend>${any ? `<label><input type="radio" name="${name}" value="" checked><span>Either</span></label>` : ''}<label><input type="radio" name="${name}" value="F"${any ? '' : ' checked'}><span>Girl</span></label><label><input type="radio" name="${name}" value="M"><span>Boy</span></label></fieldset>`;
  const text = (id, name, label, ph, req) => `${vh(id, label)}<input class="fld" id="${id}" name="${name}" type="text"${req ? ' required' : ''} autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="20" placeholder="${ph}">`;
  const out = '<ul class="gen-list" aria-live="polite"></ul>';
  const shuffleBtn = '<button type="submit" class="btn">Shuffle</button>';
  const card = (id, title, lede, form, tone) => `<section class="card gen gen-${tone}" id="${id}" data-gen="${id}" aria-labelledby="${id}-h">
<h2 class="ser gen-h" id="${id}-h">${title}</h2>
<p class="small gen-desc">${lede}</p>
<form class="gen-form">${form}</form>
${out}
</section>`;

  const stateOpts = model.states ? [...model.states.values()].sort((a, b) => (a.name < b.name ? -1 : 1)).map((s) => `<option value="${h.esc(s.code)}">${h.esc(s.name)}</option>`).join('') : '';
  const sections = [
    card('vintage', 'Vintage revival', `Names that were in the top 200 in some year from 1880 to 1930, but given to fewer than 500 babies of that sex in ${L}.`,
      `${sexSel('sex', false)}<span class="gen-f">${letterSel('v-letter')}</span><span class="gen-f">${lenSel('v-len')}</span>${shuffleBtn}`, 'cream'),
    card('combo', 'First and middle name', `A modern first name (top 300 in ${L}) with a middle name from the top 200 of 1900 to 1950. Pairs have different syllable counts and first letters, and the first name does not run into the middle name (no Emma Anne).`,
      `${sexSel('sex', false)}<span class="gen-f gen-grow">${text('c-first', 'first', 'Your first name (optional)', 'Your first name (optional)', false)}</span>${shuffleBtn}`, 'pink'),
    card('blend', 'Name blend', 'Join the start of one name to the end of another. Only blends that SSA has recorded for at least 5 babies in some year are shown.',
      `<span class="gen-f gen-grow">${text('b-a', 'a', 'First name', 'e.g. Mason', true)}</span><span class="ser gen-plus" aria-hidden="true">+</span><span class="gen-f gen-grow">${text('b-b', 'b', 'Second name', 'e.g. Lily', true)}</span><button type="submit" class="btn">Blend</button>`, 'cream'),
    card('sibling', 'Sibling names', 'Type a first child’s name. You get names that peaked within 5 years of it, at a similar level (peak between half and double), for the same sex.',
      `<span class="gen-f gen-grow gen-wide">${text('s-name', 'name', 'First child’s name', 'First child’s name, e.g. Liam', true)}</span><button type="submit" class="btn">Find siblings</button>`, 'yellow'),
    card('rare', 'Rare but real', `Names given to 5 to 50 babies of that sex in ${L}. Every one is in the SSA data.`,
      `${sexSel('sex', false)}<span class="gen-f">${letterSel('r-letter')}</span><span class="gen-f">${lenSel('r-len')}</span>${shuffleBtn}`, 'cream'),
  ];
  if (model.states) sections.push(card('state', 'Born in my state', `Names that grew the most in a state from ${L - 1} to ${L} (at least 10 babies there in ${L}) and are not in the national top 100 for that sex.`,
    `<span class="gen-f">${vh('st-code', 'State')}<select class="sel" id="st-code" name="state">${stateOpts}</select></span>${sexSel('sex', true)}${shuffleBtn}`, 'mint'));

  const jump = [['vintage', 'Vintage'], ['combo', 'First + middle'], ['blend', 'Blend'], ['sibling', 'Siblings'], ['rare', 'Rare'], ...(model.states ? [['state', 'My state']] : []), ['saved', 'Saved']];
  const count = model.states ? 'Six' : 'Five';
  const body = `<section class="sec gen-hero">
${SPARK('gen-spark-a')}${SPARK('gen-spark-b')}
<div class="eyebrow">Baby name generator</div>
<h1 class="ser h1">${count} ways to<br>find <span class="gen-one">the one</span>.</h1>
<p class="lede">All built from real SSA baby names data, ${FY} to ${L}. Every suggestion shows how many babies got the name. Tap the heart to save a name on this device.</p>
<nav class="gen-jump" aria-label="Generators"><ul>${jump.map(([id, t], i) => `<li><a class="pill${i === 0 ? ' on' : ''}" href="#${id}">${t}</a></li>`).join('')}</ul></nav>
</section>
<section class="sec gen-stack">
<section class="card gen gen-yellow gen-shared" id="shared" hidden aria-labelledby="shared-h"><h2 class="ser gen-h" id="shared-h">A shared list of names</h2><p class="small gen-desc">Someone sent you these names. Each one is a real SSA name.</p><ul class="gen-list" aria-live="polite"></ul><div class="gen-btns"><button type="button" class="btn" id="shared-save">Save all to my list</button></div></section>
<div id="gen-root" class="gen-root" data-first="${FY}" data-latest="${L}">
<noscript><p class="card gen gen-cream">The generators need JavaScript. You can still browse <a href="/rare/">rare names</a>, <a href="/rising/">rising names</a> and <a href="/year/">names by year</a>.</p></noscript>
${sections.join('\n')}
<section class="card gen gen-cream gen-saved" id="saved" aria-labelledby="saved-h">
<h2 class="ser gen-h" id="saved-h">Saved names</h2>
<p class="small gen-desc">Saved on this device only (nothing is sent anywhere).</p>
<ul class="gen-list" aria-live="polite"></ul>
<div class="gen-empty">${MOON}<span class="body">No saved names yet. Tap a heart to save one.</span></div>
<div class="gen-btns"><button type="button" class="btn share-btn" id="saved-share" data-share-text="My baby name list on NameSince" data-share-url="/generator/">Share list</button><button type="button" class="pill" id="saved-clear">Clear list</button></div>
</section>
</div>
<div class="gen-how">
<h2 class="ser gen-how-h">How the generators work</h2>
<p class="small">Each generator follows a fixed rule on the counts from Social Security card applications. There is no AI and nothing is made up: a name only appears if SSA recorded it. Boy and girl counts are as recorded by SSA. Spelling variants are counted separately.</p>
<p class="small">Names given to fewer than 5 babies in a year are not included by SSA. Syllables are counted by vowel groups, so a few names may be counted one off.</p>
</div>
</section>`;

  files.push({
    path: 'generator/index.html', url: '/generator/', lastmod: model.dataDate, sitemap: true,
    html: h.layout({
      title: 'Baby name generator: vintage, rare, sibling and middle names | NameSince',
      description: `Find baby names with six rule-based generators: vintage revivals, first and middle pairs, name blends, sibling names, rare names and state favorites. Real SSA counts through ${L}.`,
      head: GCSS, canonical: '/generator/', body, scripts: ['/assets/generator.js'],
    }),
  });
  return files;
}
