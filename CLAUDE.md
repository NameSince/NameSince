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
- **Analytics: read "Owner switch (GA4)" below before touching GA4, GTM, the consent block or the page `<head>`.** The tag must only ever load through `OWNER_GA_JS`.
- **Contact address: `hello@namesince.com`** (owner 2026-12-25; it replaced the old ArtivicoLab Gmail address). Always a plain `mailto:` link: the footer (`html.mjs`, the sign line after "Made by Artivico Lab", the address as the link text) and the privacy page (`#contact`). Use no other address; `grep -rE "artivicolab[@]gmail" scripts src dist` prints nothing.
- Keep dist under 19,500 files. Name pages are the flexible part.

## Owner switch (GA4)

- **What it does:** opening any page with `?owner-gradi-7429` stores `localStorage['owner-gradi-7429'] = '1'` in that browser; from then on gtag.js (GTM-KPMGBDTW) is never added, so there is no request to googletagmanager.com or google-analytics.com and nothing is counted on that device. `?owner-gradi-7429=off` removes the flag (and the older `ns_owner` key, which is still honoured). Links: https://namesince.com/?owner-gradi-7429 and https://namesince.com/?owner-gradi-7429=off. The param stays in the address bar on purpose (no `history.replaceState`), so the owner can see the switch was taken.
- **Where:** `OWNER_GA_JS` in `scripts/lib/html.mjs`, written by `layout()` into every page's `<head>` right after the Consent Mode v2 defaults (`CONSENT_JS`). It is the only thing that adds the gtag.js script; there is no static `<script src=...gtag/js>` tag. `dataLayer` and `gtag()` are always defined (by `CONSENT_JS` and the block after), so code calling them never throws when the tag is skipped. The cookie banner and consent updates in `src/assets/app.js` are unchanged.
- **Live host only:** the tag loads only on `namesince.com` and `www.namesince.com`. Localhost, the Cloudflare Pages copy (`*.pages.dev`), previews and copies never load it.
- **Test opt-in:** a browser test that needs GA requests on another host sets `localStorage['ga-local'] = '1'` first (for example in a Playwright init script).
- **If localStorage is blocked:** the owner flag cannot be read, so GA loads as normal on the live host (and still never off it).
- **Rule for future work:** every new page, template, 404 or embed must go through `layout()` or carry `OWNER_GA_JS` before the tag would load. Never add a second GA or GTM loader (a static gtag.js tag, a GTM snippet, a first-party sender) that skips this check, and never move the check after the tag.
- **Verify:** `npm run build:local`, then grep `dist` for `googletagmanager.com/gtag/js`: it must appear only inside `OWNER_GA_JS`. In headless Chrome, count requests to googletagmanager.com and google-analytics.com: live host (or `page.route` emulating it) loads the tag; `?owner-gradi-7429` then two other pages give 0; `?owner-gradi-7429=off` loads it again; localhost without `ga-local` gives 0.

## Commands

```
npm run build:local   # node scripts/build.mjs --allow-missing-states
npm run build         # strict, as CI runs it (fails without namesbystate.zip)
npm run serve         # http://localhost:8090
node scripts/indexnow.mjs   # post-deploy ping; reads dist/build-meta.json {urls}; no-op without INDEXNOW_KEY
```

## Name page titles (Search Console, 2026-12-29)

Most search impressions are "how many people are named X" / "how many X are in the world" (position about 7 on mobile, CTR near 0). So the name page `<title>` and description lead with the count: "Noah name popularity: 534,622 US babies since 1880 | NameSince" (the brand is dropped when the title would run past about 62 characters), and a "How many babies named X were born in the US?" card (`.nm-qa`) answers it, saying it counts US babies born, not everyone with the name today, and has no worldwide count. Keep the count in the title; recheck CTR in Search Console after a few weeks.

## IndexNow

- **Key:** the GitHub secret `INDEXNOW_KEY` (32 lowercase hex characters). Every CI build gets it as an env var, and `build.mjs` writes `dist/<key>.txt` containing exactly the key (no newline), served at `https://namesince.com/<key>.txt`. A local build without the env var writes no key file; that is fine (localhost is never pinged). Changing the secret changes the key file on the next deploy.
- **When it pings:** only a push that changed `data/raw/` (new SSA data, about once a year), after the deploy. Code pushes, manual runs and the monthly re-deploys do not ping.
- **What it sends:** every URL in `dist/build-meta.json` `urls` (the sitemap list, about 17,300 in December 2026), in POSTs of at most 10,000 (IndexNow's per-request limit) to `api.indexnow.org`. A full resend is right there, since new data changes every page.
- **Never fails the deploy:** the script always exits 0 and the step has `continue-on-error: true`.
- **Dry run:** `INDEXNOW_KEY=<key> node --input-type=module -e "globalThis.fetch=async(u,o)=>{const b=JSON.parse(o.body);console.log(b.keyLocation,b.urlList.length);return {status:202}}; await import('./scripts/indexnow.mjs')"` (needs a built `dist/`).
