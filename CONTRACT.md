# NameSince build contract (shared by every module)

Pure static site. Node 22, **zero npm dependencies** (only `node:` built-ins). ES modules (`.mjs`).
Blueprint: `~/Downloads/NameSince Blueprint v2.pdf` (sections referenced as §N).
Site URL: `https://namesince.com`. Output dir: `dist/`. All pages are `dir/index.html` (pretty URLs with trailing slash).

## Layout

```
data/raw/YYYY/names.zip          SSA national (yobYYYY.txt files: Name,Sex,Count)
data/raw/YYYY/namesbystate.zip   SSA states (XX.TXT: ST,Sex,Year,Name,Count)  — may be absent locally
data/filter.txt                  junk names, one per line, case-insensitive (§7)
scripts/build.mjs                orchestrator: load model -> checks -> render all pages -> file-count check
scripts/lib/zip.mjs              minimal zip reader (central directory + zlib.inflateRawSync)
scripts/lib/data.mjs             export async function loadModel({ rawDir, allowMissingStates }) -> Model
scripts/lib/checks.mjs           export function runChecks(model) -> string[] errors (empty = ok)
scripts/lib/html.mjs             layout(), esc(), fmt(), helpers (see below)
scripts/lib/chart.mjs            export function nameChart(series, opts) -> inline <svg> string
scripts/lib/metaphone.mjs        export function doubleMetaphone(word) -> [primary, secondary]
scripts/lib/pages/home.mjs       export function render(model, h) -> [{path, html}]
scripts/lib/pages/name.mjs       export function render(model, h) -> [{path, html}]
scripts/lib/pages/year.mjs       ...  (also state.mjs, rising.mjs, rare.mjs, quiz.mjs, about.mjs, turning.mjs, notfound.mjs, ages.mjs)
scripts/lib/alive.mjs            §13 life tables: loadLifeTables, survival, addAlive, aboutCount, ALIVE_NOTE
scripts/lib/json.mjs             export function writeJson(model, outDir) -> writes /data/search/*.json, /data/birthday.json, /data/quiz.json, /data/age-quiz.json ({ ref, pool: [[name, slug, medianAge, aliveAbout]] }, only with alive estimates)
scripts/lib/sitemap.mjs          export function writeSitemaps(urls, outDir, siteUrl='https://namesince.com')  urls=[{loc, lastmod}]
scripts/indexnow.mjs             post-deploy ping
src/assets/*                     copied verbatim to dist/assets/ (style.css, app.js, search.js, birthday.js, quiz.js, icons/ (favicons, app icons), manifest.webmanifest, optional hero.webp)
```

A page module returns `[{ path: 'name/olivia/index.html', html: '<!DOCTYPE html>...', url: '/name/olivia/', lastmod: 'YYYY-MM-DD', sitemap: true }]`.
`build.mjs` writes them and collects sitemap entries. Page modules never write files themselves.

## Model (returned by loadModel)

```js
{
  years: [1880, ..., 2025],        // contiguous
  firstYear: 1880, latestYear: 2025,
  Y: 146,                          // years.length; index i <-> year firstYear + i
  dataDate: '2025-05-09',          // mtime of latest yob file inside the zip (honest lastmod for data pages)
  buildDate: '2026-12-23',         // UTC today
  buildYear: 2026,
  totals: { F: Int32Array(Y), M: Int32Array(Y) },   // all babies per year per sex (after filter)
  rowsLatest: 31227,               // rows in latest yob file
  names: Map<string slug, NameRec>, // slug = lowercase name, letters only, e.g. 'olivia'
  ranked: { F: string[][], M: string[][] },  // ranked[sex][yearIdx] = slugs sorted by count desc (that sex, that year)
  pageSlugs: Set<string>,          // slugs that get /name/<slug>/ pages (top ~17,000 by total + latest top 1000 each sex, capped by file budget)
  states: null | Map<string code, StateRec>,  // 'GA' -> StateRec; 51 incl DC. null when state zip absent
  stateYears: [1910..latest],
  territories: null | Map<'PR'|'TR', TerritoryRec>,  // from namesbyterritory.zip if present; NEVER added to totals/names
  issues: { badNames, testRows, filteredCount, filter, missingStates? },  // raw-data problems for checks.mjs (internal)
}
// pageSlugs.size == 17,000 total (latest top 1000 per sex first, then filled by all-time total), trimmed by build.mjs if the file budget needs it.

NameRec = {
  slug: 'olivia', name: 'Olivia',      // display name, SSA capitalization
  F: Int32Array(Y) | null, M: Int32Array(Y) | null,   // counts per year index; null if never recorded for that sex
  total: number, totalF: number, totalM: number,
  peakYear: number, peakCount: number,               // combined F+M per year
  first: number,                                      // first year with any count
  rank: { F: Int16Array(Y) | null, M: ... },          // 1-based rank that year among that sex, 0 = unranked. ONLY filled for pageSlugs (null otherwise)
  states: null | { latest: [[code, count], ...] sorted desc (latest year, F+M),
                   allTime: [[code, count], ...] sorted desc (1910..latest, F+M) },  // only for pageSlugs; top 10 each
}

StateRec = {
  code: 'GA', name: 'Georgia', slug: 'georgia',
  totals: { F: Int32Array(SY), M: Int32Array(SY) },    // SY = stateYears.length
  latestTop: { F: [[slug, count], ...top 100], M: [...] },
  number1: { F: [{ year, slug, count }...per year], M: [...] },
  distinct: [ { slug, count, stateShare, nationalShare, ratio, sex } ... top 30 ]  // popular here, not nationally (latest year; state count >= 25)
}

TerritoryRec = same shape as StateRec, plus years: [1998..latest] (totals arrays indexed by years).
  PR: { code:'PR', name:'Puerto Rico', slug:'puerto-rico' }
  TR: { code:'TR', name:'Guam, USVI, American Samoa and N. Mariana Islands', slug:'other-territories' }  // SSA combines these
  Pages: /territory/, /territory/puerto-rico/, /territory/other-territories/ (scripts/lib/pages/territory.mjs).
  Every territory page says: "SSA publishes territory data separately; these babies are not in the national totals." and "data since 1998".
```

Helpers on `h` (from html.mjs): `h.layout({ title, description, canonical, body, head?, bodyClass?, scripts? [] })`,
`h.esc(s)`, `h.fmt(n)` (1,234), `h.plural(name)` (Olivia->Olivias, James->Jameses? — use name + "s" except ending in s/x/z/ch/sh -> + "es"),
`h.nameLink(model, slug)` (anchor to /name/slug/ if in pageSlugs else to /search/?q=Name... actually `/?q=Name#search`), `h.yearLink(y)`, `h.stateLink(rec)`, `h.SEX = { F: 'girls', M: 'boys' }`.
As built: `h.nameLink(model, slug, text?)` -> `<a>`, `h.nameHref(model, slug)` -> URL only (fallback `/?q=Name#search`), `h.yearLink(y, text?)`, `h.stateLink(rec, text?)`, `h.SITE`, `h.setSiteInfo({ latestYear, dataDate })` (build.mjs calls it so the footer shows "Data through {latestYear}"). layout() always adds `/assets/app.js`; `scripts` adds more. Share buttons: `<button class="share-btn" data-share-text="..." data-share-url="/path/">Share</button>` (app.js adds the icon); JS can use `NS.shareButton(text, url)`. search.js exposes `NS.lookup(name)` and `NS.yearCount(info, year, sex?)`.

## Design tokens (style.css; light + dark)

Warm watercolor paper like MeatLookup (`~/meatlookup/static/css/ds.css`): paper bg `#f6f1e7`, white cards `--card`,
radius 14px, soft shadow `0 6px 20px rgba(60,40,20,.08), 0 1px 2px rgba(60,40,20,.06)`, system font stack.
Accent (UI) `#6b4fa3`-ish plum is NOT required; use a warm ink accent `--accent: #b5482b`.
Chart series (validated with dataviz validator): girls `--girls: #d9603f` (coral), boys `--boys: #00918a` (teal);
dark mode girls `#e8785c`, boys `#21aaa2`, dark surface `#26221d`. Single-series accent chart color = `--accent`.
Classes every page may use: `.wrap`, `.card`, `.grid2`, `.kicker`, `.lede`, `.facts`, `.rank-list` (ol), `.chip`, `.btn`, `.note` (small grey), `.stat` (big number + label), `.share-btn` (data-share-text, data-share-url), `.tbl` (table).

## Wording rules (§8, §11) — enforced everywhere

- Footer on every page: "Independent site. Not affiliated with the Social Security Administration. Data: SSA baby names from Social Security card applications." plus "Names given to fewer than 5 babies in a year are not included by SSA." plus "Data through {latestYear}".
- Say "babies" / "Social Security card applications", never "people alive", never "alive".
- Boy/girl numbers carry "as recorded by SSA".
- Exact counts say "were born"; month/day estimates always say "about" + note "Estimate: spreads each year's births evenly. Data: SSA baby names."
- No name meanings or origins. No SSA logo.

## Browser data files

- `/data/search/{xx}.json` — xx = first two lowercase letters. Array of `[name, hasPage(0|1), fStart, fCounts[], mStart, mCounts[]]`
  where fStart is the year of the first count and fCounts runs contiguous to the last nonzero (zeros inside kept); `fStart=0, []` when none. Sorted by total desc.
- `/data/birthday.json` — `{ firstYear, latestYear, top: { "1985": [["Jennifer", 31000], ...top 12 F+M combined by name], ... } }`
- `/data/quiz.json` — `[[name, peakDecade, total], ...]` names with a sharp decade peak.
- Name pages embed their own series as `<script type="application/json" id="series">{"first":1880,"F":[...],"M":[...]}</script>` for the birthday box and chart scrubbing (`/assets/scrub.js`: every chart shows a year and its numbers under the mouse or a sideways finger slide; home, name and /boys-vs-girls/ charts).

## Birthday (§11)

Ages on home strip: 18, 21, 30, 40, 50, 65, 100. Birth year = visitor's LOCAL year − age. Skip ages whose birth year > latestYear.
Year count exact ("were born"); month = year/12 "about"; day = year/365 rounded "about". Never "alive".
`/turning/{age}/` for ages 1..100 (build year based; JS notes if visitor's year differs).

## File budget

Total files in dist < 19,500 (check after write; exit 1 if over). Name pages are the flexible part.

## Blueprint v4 additions (owner, 2026-12-23) — `~/Downloads/NameSince Blueprint v4.pdf`

- **§12 Name generator** at `/generator/`: browser-only, rule-based, no AI, every result a real SSA name with its real count; data in `/data/gen/*`, under 2 MB total, split by letter. Files: `scripts/lib/pages/generator.mjs`, `src/assets/generator.js`, `src/assets/generator.css`.
- **Territories**: `data/raw/YYYY/namesbyterritory.zip` (PR.TXT, TR.TXT, 1998+). Pages under `/territory/`. Never added to national totals.
- **§13 Alive today / average age** (on since 2026-12-29): source is the owner's PDF of SSA Actuarial Study 120 (`data/raw/lifetables/as120.pdf`), Table 7 cohort life tables, extracted once to `data/raw/lifetables/as120-table7-lx.csv` by `scripts/extract-lifetables.mjs`. No births page is needed: each name's shares come from the name data itself. `scripts/lib/alive.mjs` sets `rec.alive = { n, F, M, avg, median }` and `model.aliveRef` (build year); the feature turns itself off when the CSV is absent. Pages `/oldest-names/`, `/youngest-names/` (`scripts/lib/pages/ages.mjs`, `src/assets/p-ages.css`), age quiz `/age-quiz/`. See CLAUDE.md "Alive-today estimates (§13)".
- **"Alive" wording, precise rule:** birthday counter (§11) numbers are babies born — never "alive". Only §13 estimates may say alive, and always as "estimated" / "about", with the footnote: "Estimate using SSA baby names and SSA cohort life tables (Actuarial Study 120). Does not count immigration, emigration or name changes." Build fails if any alive estimate exceeds total babies for that name.

## Search shard splitting (2026-12-23)

A two-letter shard bigger than `SPLIT_BYTES` (150 KB, `scripts/lib/json.mjs`) is split: `xx.json` becomes
`["*", ...top 40 rows, ...every two-letter name]` and the full rows move to `xxx.json` by first three letters.
Readers (`search.js` `rowsFor`, `year.js` `rowsFor`, `generator.js` `rowOf`) load the three-letter shard when
`rows[0] === "*"` and the query has 3+ letters. Worst first load is about 61 KB gzipped (mar.json).
StateRec also has `rising: [{slug, sex, count, prev, gain}]` (latest vs previous year, count >= 10, top 60), used by
the generator's "Born in my state".
