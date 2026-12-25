# NameSince.com: notes for AI sessions

Static site: Node 22 build with zero npm dependencies (`node:` built-ins only, ES modules) that writes pure HTML/CSS/JS to `dist/`. GitHub Actions (`.github/workflows/build.yml`) builds it and deploys to GitHub Pages (custom domain namesince.com; an optional Cloudflare Pages copy, project `namesince`, runs only once the `CF_API_TOKEN` secret is set).

**Read `CONTRACT.md` first.** It defines the module layout, the Model shape, page module return format, design tokens, browser JSON formats and wording. Blueprint: `~/Downloads/NameSince Blueprint v4.pdf` (v4 supersedes v2; adds §12 generator and §13 alive-today estimates).

## Hard rules

- **Safety checks (blueprint section 7)**: the newest year has more than 25,000 rows, the national total is within 10% of the prior year, names are 2+ letters and letters only, `data/filter.txt` junk is removed, dist has fewer than 19,500 files, and any TEST record fails. Any failure means `exit 1`. Never weaken or skip a check to get a build through.
- **Fake data never deploys.** Test fixtures must carry TEST markers so CI refuses them. Never commit fixture zips to `data/raw/`.
- **Never bypass SSA's 403.** No proxies, spoofed headers or scrapers. The owner downloads the zips in a browser once a year into `data/raw/YYYY/`.
- **Wording (section 8)**: the footer disclaimer is on every page. Include "Names given to fewer than 5 babies in a year are not included by SSA." Say "babies" or "Social Security card applications". Birthday-counter and count numbers are babies born: **never "alive"**. Only §13 life-table estimates may say alive, always "estimated"/"about" with the Actuarial Study 120 footnote (see CONTRACT.md "Blueprint v4 additions"). Boy/girl numbers say "as recorded by SSA". Exact counts say "were born". Month/day estimates say "about" and carry the estimate note.
- **No name meanings or origins.** Never merge spelling variants into one total.
- No SSA logo, no personal info in analytics, secrets only in GitHub secrets (`CF_API_TOKEN`, `CF_ACCOUNT_ID`, `INDEXNOW_KEY`).
- Owner GA4 switch: open any page with `?owner-gradi-7429` and this browser stores `localStorage.ns_owner = '1'`; from then on gtag.js (GTM-KPMGBDTW) is never requested on this device. `?owner-gradi-7429=off` removes the flag. The check is `OWNER_GA_JS` in `scripts/lib/html.mjs`, which runs before the tag and injects gtag.js itself (so there is no static `<script src=...gtag/js>` tag; keep it that way, a static tag would load before the check). The param is stripped from the address bar with `history.replaceState`; visitors see nothing. If localStorage is blocked, GA4 loads as normal.
- Keep dist under 19,500 files. Name pages are the flexible part.

## Commands

```
npm run build:local   # node scripts/build.mjs --allow-missing-states
npm run build         # strict, as CI runs it (fails without namesbystate.zip)
npm run serve         # http://localhost:8090
node scripts/indexnow.mjs   # post-deploy ping; reads dist/build-meta.json {urls}; no-op without INDEXNOW_KEY
```
