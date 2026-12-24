# NameSince.com

Every US baby name since 1880. Type a first name and see how popular it has been every year, where it is popular, and which names are rising and falling.

The site is plain HTML, CSS and JavaScript. A small Node script turns the free Social Security baby names files into about 19,000 static pages. GitHub Actions runs that script and puts the result on Cloudflare Pages. There is no server and no database, and nothing to install from npm.

## Updating once a year (about 5 minutes)

SSA puts out new data once a year, usually around Mother's Day in May.

1. Open https://www.ssa.gov/oact/babynames/limits.html **in your browser**.
2. Download **National data** (`names.zip`) and **State-specific data** (`namesbystate.zip`).
3. Make a folder named after the newest year in the data, for example `data/raw/2026/`, and put both zips in it. Keep the file names `names.zip` and `namesbystate.zip`.
4. Commit and push to `main`:
   ```
   git add data/raw
   git commit -m "SSA data 2026"
   git push
   ```
5. GitHub Actions builds the site, runs the safety checks, deploys it, and tells search engines (IndexNow) that the pages changed. Check the **Actions** tab on GitHub. A green run means the site is live.

If a check fails the run turns red and **nothing is deployed**. Last year's site stays up, so read the error, fix it, and push again.

**Do not get around SSA's 403.** SSA blocks scripts (curl and the like get "403 Forbidden"), but the browser download works fine. Never use proxies, fake browser headers or scrapers to get past it. One manual download a year is the plan.

### What else runs on its own

- **Monthly** (the 1st): a re-deploy of the same data, so a stuck or broken deploy never stays stale. No search engine ping.
- **January 2**: a rebuild so the "turning 40 this year" pages (`/turning/40/`) use the new year.
- **Code changes**: any push to `scripts/`, `src/` or `data/filter.txt` rebuilds and deploys too. Only a push that changes `data/raw/` pings IndexNow.
- **Manually**: Actions tab, then **build**, then **Run workflow**.

## Running it on your computer

You need Node 22 or newer. Nothing to install.

```
npm run build:local   # builds dist/ (works even if namesbystate.zip is missing; state pages are skipped)
npm run serve         # open http://localhost:8090
```

`npm run build` is the strict version that CI uses. It fails if `namesbystate.zip` is missing.

## Setting up Cloudflare Pages and GitHub (one time)

1. **Create the Pages project.** Cloudflare dashboard, then **Workers & Pages**, then **Create**, then **Pages**, then **Upload assets** (Direct Upload). Name it exactly `namesince`. Upload any small folder to finish the wizard; the Action replaces it on the first run.
2. **Make an API token.** Cloudflare, then **My Profile**, then **API Tokens**, then **Create Token**, then **Custom token**. Give it the permission **Account, Cloudflare Pages, Edit** for your account. Copy the token.
3. **Find your Account ID.** It is on the right side of the Workers & Pages overview page (or in the dashboard URL).
4. **Make an IndexNow key.** Any 32-character string of letters and numbers works. For example, run `node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"`. The build publishes it at `https://namesince.com/<key>.txt` so search engines can check it.
5. **Add the 3 secrets to GitHub.** Repo, then **Settings**, then **Secrets and variables**, then **Actions**, then **New repository secret**:
   - `CF_API_TOKEN`: the token from step 2
   - `CF_ACCOUNT_ID`: the account ID from step 3
   - `INDEXNOW_KEY`: the key from step 4
6. **Run the first deploy.** Push to `main`, or go to Actions, then **build**, then **Run workflow**.
7. **Add the custom domain.** Cloudflare, then the `namesince` Pages project, then **Custom domains**, then add `namesince.com` (and `www.namesince.com` if you want it). If the domain's DNS is already on Cloudflare, it sets up the records for you.

Secrets go only in GitHub secrets. Never put them in a file in the repo.

## The file budget

Cloudflare Pages (free plan) allows **20,000 files** per site. There are about 100,000 different names, so not every name gets its own page:

- About 17,000 of the most-used names (by total babies since 1880), plus every name in this year's top 1,000, get a page like `/name/olivia/`.
- Year, state, list, turning-age and other pages take about 1,500 files.
- Every other name still works in the search box. It loads a small JSON file by the first two letters (`/data/search/ol.json`) and shows a short card.
- The build stops if the total reaches **19,500 files**. The Action checks this again before deploying.

## Safety checks (the build fails if any one fails)

- The newest year folder exists and its names file has more than 25,000 rows.
- The national total for the newest year is within 10% of the year before.
- Every name is 2 or more letters, letters only.
- Junk names (Unknown, Baby, Infant, Male, Female, Notnamed and similar) are removed using `data/filter.txt`. Add a line there to filter another one.
- Total output files are under 19,500.
- Any record marked TEST, or test data showing up in the output, stops the deploy. Fake data never goes live.
- In CI, a missing `namesbystate.zip` is a failure.
- If anything fails the build exits with an error and the site that is already live stays up.

## The hero image

The home page has a watercolor picture behind the search box. Make it in Midjourney with this prompt:

```
NameSince hero, superb freehand watercolor illustration: a sunny nursery window with a wooden crib and soft blankets, alphabet blocks on the floor, large empty wall space across the top half, vibrant cheerful colors, bright warm sunlight with soft natural shadows, white paper border --ar 3:2 --stylize 700 --chaos 10 --no text, letters, people, sad, dark
```

Save it as **`src/assets/hero.webp`**, about **1600 px wide**, and compress it (for example with squoosh.app, WebP quality around 75; aim for under 250 KB). Commit and push and it shows up on the next deploy. Until then the site uses a plain paper background.

## Wording rules (the site follows these everywhere)

- Every page footer says: "Independent site. Not affiliated with the Social Security Administration. Data: SSA baby names from Social Security card applications."
- Every page notes: "Names given to fewer than 5 babies in a year are not included by SSA."
- Say "babies" or "Social Security card applications". Never "people alive today", and never "alive" at all. A 100th birthday count is babies born that year, not people living now.
- Boy and girl numbers say "as recorded by SSA".
- Exact yearly counts say "were born". Monthly and daily birthday numbers are estimates and always say "about", with the note "Estimate: spreads each year's births evenly. Data: SSA baby names."
- No name meanings or origins. That is not in the data.
- No SSA logo. No personal info in analytics.
- Spelling variants are never merged into one total. "Similar spellings" lists each name with its own count.
