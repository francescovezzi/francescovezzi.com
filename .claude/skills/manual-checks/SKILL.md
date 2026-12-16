---
name: manual-checks
description: Run francescovezzi.com's by-hand release checks and report the results: Lighthouse (mobile) and lab web vitals on Home, About and a post, the JSON-LD for Google's Rich Results Test and the schema validator, and the W3C Feed Validator on /rss.xml. Use when asked to run the manual checks, a Lighthouse or web vitals audit, a rich results or structured-data check, a feed validation, or to check a release. They need the network and are never part of pnpm verify, CI or a hook.
---

# Manual checks

What each check is for, when it is due and what passing means: **`docs/testing.md`, "By hand"**. Read that table first, and judge the results against it. This skill is how to run them.

Run only when asked. Report what you saw and say which rows of the table fail; don't change the site, the docs' thresholds or the CSP to make a result pass. Nothing here goes into `pnpm verify`, CI or a hook.

Keep every output file in the session scratchpad directory (`$OUT` below), never in the repo.

## 1. Pick the target

**Before release: the build, served locally.**

1. `pnpm build`.
2. `pnpm preview > "$OUT/preview.log" 2>&1 &` (wrangler on :4323, with the production headers). Wait until `curl -s -o /dev/null -w "%{http_code}" http://localhost:4323/` prints `200`.
3. When done, stop it by PID: find them with `ps aux | grep -E "[w]rangler|[w]orkerd"` and `kill` those. Never `pkill -f wrangler`: it matches your own shell. Never touch the dev server on :4321 (`astro dev`), which is the container's main process.

**After release: the live site, `https://francescovezzi.com`.** It shows a change only once the deploy finished: compare `curl -s https://francescovezzi.com/ | grep -o '<meta name="build"[^>]*>'` with the commit that was deployed. A page added since the last deploy is a 404 there until that deploy has finished, so check the build meta before blaming the page.

**Pages**: `/`, `/about/` and one post. A post is the first `/writing/<slug>/` in the sitemap (`dist/sitemap-0.xml` for the build, `https://francescovezzi.com/sitemap-0.xml` live; the build's addresses say `francescovezzi.com`, so swap in `http://localhost:4323`). If the site has no posts yet, say so and skip the post.

## 2. Lighthouse and lab web vitals

PageSpeed Insights' API answers 429 without a key, so run Lighthouse itself, with Playwright's Chromium. `pnpm dlx` adds nothing to the repo. It takes about a minute per page.

```bash
export CHROME_PATH=$(cd /app && node -e 'import("@playwright/test").then(m => console.log(m.chromium.executablePath()))')
cd "$OUT"
pnpm dlx lighthouse "$URL" --form-factor=mobile \
  --only-categories=performance,accessibility,best-practices,seo \
  --chrome-flags="--headless=new --no-sandbox" \
  --output=json --output-path="$OUT/<page>.json" --quiet
```

Read each result:

```bash
node -e '
const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
console.log(Object.entries(r.categories).map(([k, c]) => `${k}=${Math.round(c.score * 100)}`).join(" "),
  "| LCP", r.audits["largest-contentful-paint"].displayValue,
  "CLS", r.audits["cumulative-layout-shift"].displayValue,
  "TBT", r.audits["total-blocking-time"].displayValue);
const ids = new Set(Object.entries(r.categories).filter(([k]) => k !== "performance")
  .flatMap(([, c]) => c.auditRefs.filter((a) => a.weight > 0).map((a) => a.id)));
console.log("failed:", [...ids].filter((id) => r.audits[id].score !== null && r.audits[id].score < 1).join(", ") || "none");
' "$OUT/<page>.json"
```

- **Expected**: `performance=100 accessibility=100 best-practices=100 seo=92`, failed: `robots-txt` and nothing else. The CSP blocks Lighthouse's read of `robots.txt` (`docs/decisions.md`, "No `connect-src`"); `Fetch of robots.txt failed … CSP violation` in `audits["robots-txt"].explanation` confirms it.
- **A real finding**: any other failed audit, a score under 100 for the other three, or a vital outside the table's range. Name the audit and read its `details` before reporting; for performance, look at `largest-contentful-paint-element` and `layout-shifts`.
- Lab numbers wobble by a few percent between runs. Run a page again before reporting a miss that is close to a threshold.

## 3. Rich results and structured data

Google's Rich Results Test and `validator.schema.org` have no API, so a person runs them. Your part is to make that quick and to read what they paste back.

1. Print the JSON-LD each page carries, so you can check it against `docs/spec.md` §7 first:

   ```bash
   curl -s "$URL" | node -e 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
     const m = [...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
     console.log(m.length + " block(s)");
     for (const x of m) console.log(JSON.stringify(JSON.parse(x[1]), null, 2));
   })'
   ```

   One block per page except Writing and the 404, which have none.

2. Tell the person what to test and where:
   - **Live**: `https://search.google.com/test/rich-results` with the address of a post and of `/about/`; `https://validator.schema.org/` with the address of Home.
   - **Before release**: save the page's HTML (`curl -s http://localhost:4323/about/ > "$OUT/about.html"`), give them the full path, and have them use the **Code** tab of each tool and paste it.

3. Ask for the tool's verdict: items detected, errors, warnings. Only errors fail. Warnings are about optional properties; list them, and don't add a property to the site to silence one.

## 4. The feed

`/rss.xml` goes to the W3C Feed Validator as SOAP, which `curl` can read.

- **Live** (once the feed is deployed):

  ```bash
  curl -s "https://validator.w3.org/feed/check.cgi?url=https%3A%2F%2Ffrancescovezzi.com%2Frss.xml&output=soap12" \
    | grep -E -o "<m:(validity|errorcount|warningcount)>[^<]*|<(m:)?(type|text)>[^<]*"
  ```

- **Before release**, the built feed as pasted text:

  ```bash
  curl -s --data-urlencode "rawdata@dist/rss.xml" -d "manual=1" -d "output=soap12" https://validator.w3.org/feed/check.cgi \
    | grep -E -o "<m:(validity|errorcount|warningcount)>[^<]*|<(m:)?(type|text)>[^<]*"
  ```

  The one warning `SelfDoesntMatchLocation` is expected here, because the feed names its live address. Any other warning, and any error, is a finding.

An HTTP error from the validator in the live form usually means the feed is not at that address yet (check it with `curl -sI`), not that the feed is invalid.

## 5. Report

One short table: page, the four scores, LCP, CLS, TBT, failed audits. Then one line each for the Rich Results Test (what the person pasted back, or "waiting for you"), the schema validator and the feed. End with which rows of the `docs/testing.md` table pass, and for each failing one the audit or message and the file it points at. Say which target you ran (build or live, and the commit) so the next run can be compared with it.
