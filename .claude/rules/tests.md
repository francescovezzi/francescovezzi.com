---
paths:
  - "tests/**"
  - "playwright*.config.ts"
---

# Tests

Reference: docs/testing.md: what a test is for (read it first), the layers, golden screenshots, and the rules of the suites (locators, clipboard probe, waits, ports). For the files here:

- If a refactor makes a test fail, either you changed what a visitor sees (a bug) or the test looked at the code and not the site. In the second case, rewrite it to check what the visitor sees, never to check less, and say so.
- `tests/unit/` and `tests/content/` (`pnpm test:unit`) run in Node with Playwright Test: no browser, no server. A unit test is the many-cases sibling of a feature test (docs/testing.md, "A unit test is the cheap sibling of a feature test"): allowed only if you can name the page or the error message where the result shows, and it asserts that result, never an intermediate value (a key, a hash, a parser's object). It runs on the frozen posts in `tests/golden/site` or on made-up data. Name new files after the feature, not the module; a unit test with nothing visible behind it is deleted or moved to the page. `tests/content` checks `public/_headers`.
- `tests/build/` and `tests/e2e/` run against the built `dist/` served by `wrangler dev`, never the dev server. `tests/build/` makes plain requests and runs once. In `tests/e2e/` and `tests/golden/` a spec's folder sets its browsers: the root is Chromium only, `layouts/` adds a phone, `browsers/` runs in all four (docs/testing.md, Which browsers). Put a new spec where its browsers are needed, not everywhere.
- A test's title says what is seen, as a sentence. Use real input (click, type, press keys, scroll); `page.evaluate` reads what the page shows, it doesn't call the site's code. A test never skips or returns early depending on the live content; what needs a post uses the fixtures.
- **Never pin a post** in `unit` (outside fixtures), `content`, `build`, `e2e` or `prod`: no slug, title, count, date or section name. Take what the test expects from the built site: the sitemap (`builtPages()`, `sitePages()`, `postPaths()` in `tests/shared/pages.ts`), the dates a page shows, the page's own head. No test imports the site's logic to compute what to expect (constants like `SITE` are fine).
- `tests/golden/` runs on a fixture build of the frozen posts, so it may pin content. `tests/golden/expected.ts` is the one table of what those posts produce; don't write a second. Never edit the fixture posts to make a test pass: they are frozen, and changing them changes every screenshot. The one exception is a new build rule for posts (a length limit, say): the fixtures follow the rules like any post and the golden build is never exempt, so edit only what the rule forces, then update the matching `rss.golden.xml` and `expected.ts`, run `pnpm test:golden:update`, and check that only the screenshots showing the edited text changed.
  - Screenshots are pixel-exact with photos masked: never loosen `maxDiffPixels` or `threshold`. A diff is a change to review; accept it with `pnpm test:golden:update` and commit the images.
  - `visual.spec.ts` resizes the window to the page's height and repaints sticky elements before each capture: keep both, and don't replace them with a reload. After changing the harness, check it is deterministic (docs/testing.md, Golden screenshots).
- `public/_headers` is the one copy of the headers: `tests/shared/headers.ts` reads it for the build and live tests. The invariants in `tests/content/headers.spec.ts` are written by hand on purpose: never derive them from the file, and never loosen one to make a header change pass.
