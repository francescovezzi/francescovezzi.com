# Testing

How the site is tested, what each layer guards, and what to do when you add, rename or delete a post. What the site is meant to do is in `docs/spec.md`; why it is built the way it is, in `docs/decisions.md`.

## What a test is for

A test lets you change the code without fear. So it must watch the one thing a change should not break: the site. It does what a visitor does (open a page, click a button, press a key, resize the window, read what is there), or what the author does (breaks a post and reads the build's error). Then it checks what that person would see. How the code gets there is not its business.

- **Test the site, not the code.** If a function breaks and no page changes, nobody is hurt, and a test of that function guards nothing. If a page changes, a test of the page already fails. So: no tests of helpers or parsers for their own sake. A refactor that leaves the site alone must not touch a test. If it does, the test looked at the code and not at the site: rewrite it to look at the site, never to check less. Two tests compare files on purpose, because no page can show the drift: the `_headers` invariants (`tests/content`) and the card colours against `tokens.css` (`link-preview-cards.spec.ts`).
- **Don't take the answer from the code.** A test that imports the site's logic to work out what to expect (`slugOf`, `parseRedirects`, `postCard`) passes when that logic is wrong. Constants (`SITE`, `ROUTES`) are fine. For the rest, read the built site, or write the value down.
- **Run the real thing.** The built `dist/`, served as production serves it, in a real browser, with real input: click, type, press keys, scroll. `page.evaluate` reads what the page shows; it doesn't call the site's own code. Fake only what can't be made to happen: a clipboard that refuses, 1.8 seconds going by.
- **Few tests, each a feature.** A test walks a feature the way a person would and checks as it goes. Five tests of one button's states are one test of the button. Every test costs time on every push and, one day, a flake. Before you write one, say what a visitor would see broken without it. If you can't, don't write it. A refactor, a rename or a new internal module needs no test.
- **A bug starts as a test.** Reproduce it on the page, watch it fail, then fix it. The test is the bug report.
- **A unit test is the cheap sibling of a feature test.** Some visible rules have many cases that would be slow to drive through a browser or a build: the ways a post is refused. The feature gets one test on the page (`tests/e2e` or `tests/golden`), and its cases run as a table in `tests/unit`. One question lets a unit test in: where does a visitor or the author see the result? If you can name the page or the error message, write it, and assert that result (the message the author reads), never an intermediate value (a key, a hash, a parser's object). Name the file after the feature, not the module under it (`post-rules.spec.ts`, not `posts.spec.ts`). If you can't name the place, the test is of the code: delete it, or move it to the page.

## Two lines of defence

Cloudflare deploys the `release` branch, which CI moves to a commit of `main` only after `pnpm verify` passes. It builds with `astro build` alone, and the ruleset that guards `release` is a setting that can be switched off, so what must hold in production still lives **in the build**, and the tests prove behaviour on top of it.

- **First line, the build, refuses a bad post.** The frontmatter schema, the rules across posts, the Markdown guard and the heading checks fail `astro build`, naming the file, line and what to fix (`docs/spec.md` §4). A broken post can't deploy, whether or not anyone ran the tests.
- **Second line, `pnpm verify`, refuses a warning and proves the site works.** `pnpm build` runs `astro build` through `scripts/build.ts`, which fails when it prints a warning (a line Astro tags `[WARN]`, or anything on stderr), so `verify`, which builds through it, stops on a warning the way it stops on a failing test. Cloudflare runs `astro build` alone, so only this line catches a warning. `verify` also runs everything below except the checks of the live site. It ends with the published-URL check, which needs the network. CI runs it, and it runs locally on demand. The pre-push hook doesn't run it: it only scans for secrets.

Settings outside this repo make the second line binding. Cloudflare's production branch is `release`, and GitHub has two rulesets:

- **`main`** requires the `verify` check on pull requests. The author can bypass it and push straight to `main`; production still waits for CI.
- **`release`** requires the `verify` check, with GitHub Actions as its source, requires linear history, and blocks force pushes and deletion. A merge commit on `main` would pass `verify` and then be refused here, so merge by rebase or squash (in a clone: `git config pull.rebase true` and `git config merge.ff only`). Nobody is on its bypass list, so a push by mistake of an unverified commit is rejected, while CI's push of the commit it just verified goes through. "Restrict updates" stays off, as it would stop CI too. It asks only for the check, not that the commit is on `main`: a pull request's commit that passed could still be pushed by hand. To take production back, revert on `main` or roll back in Cloudflare. The published-URL check can refuse the fix itself: a revert that removes an address the last release added needs a redirect, and a broken live sitemap fails every commit, the one that repairs it included. Roll back in Cloudflare first, then push.

## The layers

| Layer | Command | Where | Reads | Guards |
| --- | --- | --- | --- | --- |
| Static | `pnpm check` | source | source | Prettier, ESLint, Stylelint, `astro check` |
| Unit | `pnpm test:unit` | `tests/unit` | the frozen fixture posts, made-up data | the many cases of a rule that a page or an error message shows: what the build refuses (frontmatter, post rules, Markdown, `_redirects`, a title the card can't draw). Beside a page test of the feature |
| Content | `pnpm test:unit` | `tests/content` | `public/_headers` | the invariants the headers must keep |
| Build | `pnpm test:e2e` (project `build`) | `tests/build` | built `dist/` | the JS shipped (a byte budget, no framework), sitemap and its dates, robots, the icons and the manifest, the headers the server sends (the feed's too), the redirects it answers, no picture in `_astro/` that no page uses |
| E2E | `pnpm test:e2e` (browsers) | `tests/e2e` | built `dist/` over `wrangler dev` | every page of the site, the posts left to golden: head, CSP, titles and descriptions, the font preload, 404 at any depth, header, the About page; with the browsers below: About's layout, theme, skip link |
| Golden | `pnpm test:golden` | `tests/golden` | the fixture build `dist-golden/` | screenshots, the link-preview cards, docs/spec.md §4's table, the figures, the lists, the head of a post, the feed, draft exclusion; on every page in `PAGES` (Home, Writing, About, the 404, both post shapes): accessibility (axe), focus rings, faces; in the browsers below: no sideways scroll on any page, and post behaviour (copy, TOC) |
| Published URLs | `pnpm test:published` | `tests/prod/published-urls.spec.ts` (project `published`) | the live sitemap against `dist/` | a published address is never lost |
| Live | `pnpm test:prod` | `tests/prod` (project `live`: the rest, nothing that reads `dist/`) | the live site | headers, TLS, DNS, redirects, robots, feed |

`pnpm verify` is static, the secret scan, unit and content, e2e (build and browsers), golden, the link check and the published-URL check. The secret scan (`pnpm secrets`, gitleaks) is not a test of the site: it reads the commits `HEAD` would publish and fails on a key, a token or a private key, so the pre-push hook runs the same scan on the pushed commits, to stop one before it leaves, and CI is the second net (`docs/decisions.md`, Secret scan). The published-URL check is the one step that needs the network: offline, or with the live site down, `verify` fails. The other network checks are not in it: the live checks run after each deploy (`.github/workflows/production.yaml`), and the external links are the Links workflow's (`pnpm links:external`, on each push to `main` and weekly: `docs/decisions.md`, Link check).

### Which browsers

Where a spec sits decides the browsers it runs in, in `tests/e2e` and `tests/golden` alike, so a new spec needs no edit in the Playwright configs:

| Folder | Runs in | For |
| --- | --- | --- |
| `*.spec.ts` (the root) | Chromium | what the markup, the head, the files and the exact values say: the same in every engine |
| `layouts/` | Chromium and Pixel 7 (Chromium on a phone) | what a window's width changes: axe, focus rings |
| `browsers/` | Chromium, WebKit, Pixel 7 and iPhone 15 | what an engine or a device decides: keyboard focus, the clipboard, the OS theme, overflow, jumps, clicks |

A spec that makes plain HTTP requests and needs no page belongs in `tests/build`, which runs once. WebKit costs about twice what Chromium does, so a test goes in `browsers/` because an engine could behave differently, not because it matters.

### Content-agnostic and golden

- **Unit, content, build and e2e never pin a post.** They take what they expect from the built site itself: the sitemap says which posts exist, the dates a page shows say how they are ordered, the page's own head says what its head must repeat. Edit, delete or add posts and they keep passing.
- **A site with no published post is valid** (every post may be a draft), so nothing that needs a post lives in the live specs: the behaviour of a post page, the lists and the head of a post are checked on the fixture site, which always has posts (docs/decisions.md, "Behaviour that needs a post runs on the fixtures, not on the live site"), the head by the helper the live specs use on the site's own pages (`tests/shared/head.ts`). The page audits run there alone, on every page (docs/decisions.md, "The page audits run on the fixture site alone, on every page"). The live specs that open every page in a browser loop over `sitePages()` (Home, Writing, About and the 404), never over the real posts: looping over them as well added about 27 runs for every published post. `tests/build/posts.spec.ts` keeps that from hiding a lost post: the published posts in `src/content/writing` must be exactly the post pages in `dist/`.
- **Golden pins content on purpose.** `tests/golden/site/` holds a frozen copy of the posts, their covers and figures and the expected feed, plus a draft that must stay invisible. `pnpm build:golden` builds the site from them into `dist-golden/` (the env var `SITE_CONTENT_DIR` points the collection at the fixtures), so exact values are stable: your live posts never touch it. The script also pins the build day (`SITE_BUILD_DATE`), because the footer prints the build year: without it every screenshot would change on 1 January. `tests/golden/expected.ts` is the one table of what those posts must produce.
- **The fixtures follow the build's post rules**, the length limits included: the golden build refuses them like any other post. A new rule that a fixture breaks means editing that fixture, then `pnpm test:golden:update` for the screenshots it changes and the matching `rss.golden.xml` and `expected.ts`.
- **The kitchen-sink post** (`tests/golden/site/content/writing/kitchen-sink.md`) uses every block `docs/spec.md` §4 designs, pushed to its edges (an address with no place to break, a code line wider than any screen, a repeated and an accented heading). It is the one fixture with an `updated` day (so the two-date byline, `dateModified` differing from `datePublished`, the sitemap's `lastmod` and the feed's `lastBuildDate` all show), with `toc: true` and with a cover. When a block gets designed, add a place for it in the post, then `pnpm test:golden:update`: only the post's own screenshots and feed item change. It has two figures (`:::figure`, files in `tests/golden/site/assets/posts/kitchen-sink/`): one with a long caption of inline Markdown and a long alt, one taller with no caption, on a transparent sheet. `tests/golden/post-figures.spec.ts` and the feed spec check them (docs/decisions.md, "The kitchen sink has two figures"). It is also the post a post page's shared behaviours are driven on (docs/decisions.md, "A behaviour of a post page is driven on the kitchen-sink post, once").
- **The plain post** (`the-cost-of-cleverness.md`) is the newer one, with neither a cover nor a TOC and a title on one line: it shows the bare post page, which from 1024px is the centred layout of a post with no TOC (its 1280px screenshot), and a one-line link-preview card, and gives the lists, Keep reading and the feed a second post to put in order. Two posts can't show Home stopping at three, or Keep reading stopping at two and putting `related` posts before newer ones, so those are not pinned (docs/decisions.md, "Two published fixtures").

## Golden screenshots

`tests/golden/visual.spec.ts` screenshots one page per layout of the fixture site (Home, Writing, About, the 404, and two post shapes: a cover with a TOC, which is the kitchen-sink post, and neither) at 320, 375, 768, 840 and 1280px in the light appearance (the first three as a touch device), and at 375px in the dark one: 36 images. It compares them pixel by pixel with `tests/golden/__screenshots__/`. Photos are masked, because the site serves them re-encoded; their size and position still show.

A screenshot stands for a layout, not a post or a width: there is one width in each range the CSS breakpoints (375, 600, 821 and 1024px) cut out, and the post shapes come from `tests/golden/expected.ts`. A post's cover and its "On this page" are independent choices, each shown present and absent by the two shapes, and "On this page" also decides the post's layout from 1024px: the kitchen-sink post is the text beside the list, the plain post the centred column. A cover without a TOC, or a TOC without a cover, would add a layout they already show: the cover is frame-wide whatever the layout. A screenshot can't say where the layouts switch, or that the text sits in the middle of a window wider than the frame: `tests/golden/post-layout.spec.ts` measures where the title, the lead, the dates and the text are drawn at 1023, 1024 and 1920px. The dark appearance changes colours and no layout, so it gets a phone width; its contrast is axe's, on every page. The one exception is the header's stars, which show at night from 821px and so in no capture: `tests/golden/header-sky.spec.ts` takes the header and its clouds at 1280px in the dark appearance, a clip and not a page. More images of the same layout would only add pull-request noise.

- **A diff is a change to look at.** `pnpm exec playwright show-report playwright-report/golden --host 0.0.0.0` (http://localhost:9323) shows expected, actual and diff. If the change is intended, `pnpm test:golden:update` rewrites the screenshots that differ; commit them with the change that caused them, and read the images in the pull request like code.
- **What a screenshot can't show**: the harness sizes the window to the page, so a rule that follows the window's height shows its effect at one height (the 404 fills the 900px window it is first measured in) or never (About's portrait beside the text on a phone turned sideways), and a width between two captures isn't one. `tests/e2e` measures those in real windows (`not-found.spec.ts`, `browsers/about-layout.spec.ts`), which is not a reason to add screenshots.
- **A new page, or a new layout**, is added to `PAGES` in `tests/golden/pages.ts`, which the screenshots, the overflow check, the face check, the accessibility check and the focus-ring check all use; running `pnpm test:golden` locally writes its missing screenshots (CI refuses to). A new fixture post needs no screenshots unless its shape is new.
- **The link-preview cards** are compared too (`tests/golden/og.spec.ts`, images in `__screenshots__/og/`): the three pages' and two posts', one whose title takes a line and one whose title takes two: a card is a template filled with text, so a picture per post would show the template again. That the build draws a card for every published post and no other is `og.spec.ts`'s too. A change to the template (`src/lib/og/template.ts`) or to a page's card text redraws them; read the images in the pull request, then `pnpm test:golden:update`. That a post's head points at its own card is `tests/golden/head.spec.ts`'s.
- **Same environment**: screenshots render the same in the dev container and in CI because both use the image in the `Dockerfile`. Run them there. A different machine may render text differently.
- The visual spec resizes the window to the page's height (repeating until the page stops changing with it; the 404, which fills the window, settles in the first pass) and repaints sticky elements before each capture, which avoids two known rendering races; don't swap it for a reload after the resize. After changing that harness, or the header (the theme glyph, `docs/decisions.md`), check that the captures are deterministic: `pnpm test:stress:golden` (two cores, five runs, shuffled).

## Posts

### Add one

1. Create `src/content/writing/<slug>.md` with the frontmatter in `docs/spec.md` §4. Start it with `draft: true` while you write. A picture in the text is a `:::figure` (docs/spec.md §4): put its file in `src/assets/posts/<slug>/`. Add `toc: true` for "On this page" in the right track; without it the post is centred from 1024px. Set `updated` only for a substantive change after publishing, never for a typo or a restyle.
2. Name up to two posts in `related` if "Keep reading" should suggest them before the newest ones. `pnpm dev` shows drafts, on Writing, in the feed and as a page. Built, a draft appears nowhere, its pictures included.
3. When it is ready, remove `draft: true`. Its link-preview card (the title and the date line) is drawn by the build: there is nothing to add. `pnpm dev` shows it at `/assets/og/<slug>.png`, drafts included.
4. `pnpm build` lists every rule the post breaks at once. `pnpm verify` before pushing.

### Rename or delete a published one

The slug is the URL and the feed's guid. Add the redirect in the same change, to the new post or to `/writing/`:

```text
/writing/old-post/ /writing/new-post/ 301
/writing/old-post /writing/new-post/ 301
```

Write each rule twice, with and without the trailing slash: the server treats them as different addresses. `astro build` checks the rules (`src/lib/redirects.ts`: 301, both spellings, the target exists, no chains, no rule shadowing a page) and fails, naming the line, so a bad rule can't deploy; `tests/build/redirects.spec.ts` checks that the server answers each. `pnpm verify` ends by comparing the live sitemap with the build (`pnpm test:published`, so CI does it too), and the check fails for any address that is neither a page nor a redirect, or if it can't read that sitemap. Change the slug too wherever another post's `related` names it (the build refuses one left behind). Also rename or delete the post's cover and its figures folder (`src/assets/posts/<slug>/`) with it, and after a rename change each figure's `src` (the build says which). Nothing fails for a file left behind, but it is a dead file. The card follows the slug by itself.

### What the build checks

Frontmatter shape (the length limits on a title and an excerpt included; `updated` later than `date`; `toc: true` needs a `##` section), a slug file name, no future dates (drafts excepted), unique titles, `related` slugs that name other posts (no draft, from a published one), cover size and shape, figure width, a slug that isn't the name of a page's card, and the Markdown rules, a figure's included (`docs/spec.md` §4). Links to other pages are checked by `pnpm links` (lychee over `dist/`, fragments included), so a link to a deleted post fails `verify`.

## Adding a page, a script or a route

The tests that follow the built site cover a new page without an edit, and fail where a decision is needed:

- `tests/e2e/header.spec.ts` doesn't know which link a new page should mark: add it.
- `tests/build/client-js.spec.ts` holds the JavaScript the site may ship to a byte budget (`JS_BUDGET_BYTES`, a few KB above what it ships today): a small script fits, a framework doesn't, and a script that needs more raises the budget on purpose.
- `tests/golden/pages.spec.ts` fails until a new page is in `PAGES` (`tests/golden/pages.ts`), the list the screenshots and the accessibility, focus-ring, face and overflow checks run on.
- A change to `public/_headers` needs no test edit: the build and live tests read the file. `tests/content/headers.spec.ts` holds what it must keep (the CSP, HSTS, caching, who may be embedded): loosening one is a deliberate edit there, with the reason.

## Rules of the suites

- A test's title says what is seen, as a sentence (`/about/ has no accessibility violations in the dark appearance`), not where it is (`page /about/`).
- A test that loops over pages takes them from the site (`tests/shared/pages.ts`: `sitePages()` for a spec that opens every page in a browser, which leaves the posts to the golden suite); one that needs a known post uses the fixtures. A test never behaves differently depending on what the live content holds: no early return, no skip for "this post has no sections".
- A fact is checked once, in the layer where a visitor would see it. The build already refuses a card of the wrong size, so no test repeats it for every card; the e2e head spec only checks that the card is served as an image the platforms accept.
- Locate elements by role, label or text, never by class.
- Stub the clipboard with `installProbe` (`tests/shared/probe.ts`), which also records CSP violations; `{ refuseCopy: true }` makes the write fail.
- Wait on conditions, never on fixed sleeps. CI retries twice and fails a test that needed a retry.
- A state that lasts a fixed time on screen (the 1.8 s "Copied") is driven with the fake clock in `tests/shared/clock.ts`, never raced against the real timer: a browser starved of CPU skips the frame that draws it, and the test then fails on a slow run only.
- The live checks (`tests/build`, `tests/prod`) obey the same: no post and no cover to count on. The rule that lets other origins embed the feed's cover JPEGs (`/_astro/*.jpg`) is therefore checked on About's portrait, the one JPEG every build has (`siteAssets` in `tests/shared/headers.ts`), and on the fixtures' feed (`tests/golden/feed.spec.ts`), never only on the live feed's covers.
- Use `expect.soft` when one test checks many independent properties.
- Ports are in `tests/shared/ports.ts`; the dev server (4321) is never used by a test.

## When a test is flaky

CI retries twice and fails a test that needed a retry, so a flake is a red build. Reproduce it before fixing it, then change one thing at a time until it stops. Run these in the dev container (`taskset` is Linux).

**Reproduce.** `pnpm test:stress` (the e2e suite) and `pnpm test:stress:golden` run on two cores, five times each, in shuffled order, with no retries, and keep a trace of every failure in `test-results/stress/` and `test-results/stress-golden/`. A run wipes its folder, so look at a failure before running again. Playwright's flags go after the script, so one test is `pnpm test:stress -g "<title>" --project=webkit --repeat-each=100`. A trace opens with `pnpm exec playwright show-trace --host 0.0.0.0 --port 9323 <trace.zip>` (http://localhost:9323).

**Isolate.** Read what the trace says, or vary one thing:

| The test … | It points at |
| --- | --- |
| fails alone on all cores, `--repeat-each=100` | not a flake: a bug in the test or the site |
| passes alone, fails among the others | load: it races something in real time (a timer, a frame, a layout shift). The trace's timings show it: a click that took 800 ms, a gap of 2 s between the page's frames |
| fails only with one `--shuffle=<seed>` (the run prints it) | state shared between tests, or their order |
| fails in one browser | that engine: `--project=<name>` |
| fails when the site is built on another day | the clock: build on that day, then `diff -rq` it against a normal build (below) |

To build on another day: `FAKE_NOW=2027-06-15T12:00:00Z NODE_OPTIONS="--import ./tests/shared/build-clock.ts" pnpm exec astro build --outDir dist-clock`, with the golden build's `SITE_BUILD_DATE` and `SITE_CONTENT_DIR` (see `build:golden` in package.json) in front, and `diff -rq dist-golden dist-clock`. The golden build is byte-identical whatever the day; a file that differs read the clock. Never preload it into a test run: a frozen clock stops Playwright's own timeouts.

**Fix** at the cause, with what the suites already use: a state that lasts a fixed time gets the fake clock (`tests/shared/clock.ts`); a state that settles gets a retrying `expect` or `expect.poll`, never a single read; a page being measured gets `waitForRender`. A longer timeout, a looser tolerance or a retry hides the flake and moves it to a slower machine.

## By hand

Not automated, because they need an outside tool, a third party's judgement or the live site, and their verdict moves with the tool's version as well as with the site. None is in `pnpm verify` or CI: a Lighthouse update or a Google outage would stop a release for a reason that is not in the change. Run them after a release that changes what they look at, and the first time a kind of page is live. The `manual-checks` skill (`.claude/skills/manual-checks/SKILL.md`) has the commands, so ask Claude to run it; it reports, and a person decides.

| Check | Run it after a change to | Pass means |
| --- | --- | --- |
| **Lighthouse** (mobile) on Home, About and a post | the head, fonts, images, styles, scripts, `_headers` | Performance, Accessibility and Best Practices 100. SEO 92, with "robots.txt is valid" the only audit that fails: the CSP blocks Lighthouse's read of the file (`docs/decisions.md`). Any other failed audit is real |
| **Web vitals, lab**: the same runs | the same | LCP at most 2.5 s, CLS at most 0.1, TBT at most 200 ms (TBT stands in for INP, which only field data measures). The page is static and ships almost no JS, so a miss means an image, a font or a layout shift, not code |
| **Web vitals, field**: Search Console, Experience, Core Web Vitals | a look once a quarter, or after a large change in page weight | Real Chrome users' data, so it fills only once a page has enough traffic: on a site this size an empty report is normal, and a red one is worth a Lighthouse run. Not a gate, and not scriptable |
| **Rich Results Test** (`search.google.com/test/rich-results`) on a post and About | the JSON-LD (`src/lib/seo.ts`), the cover crops, the dates | No errors. Warnings are about optional properties: read them, and don't add a property only to silence one. The tests check the values the build writes; only Google's parser says whether it accepts them. It has no API, so a person pastes the page's address (or its HTML, before release) |
| **Schema validator** (`validator.schema.org`) on Home | the same | No errors. Home's WebSite and Person have no rich result of their own, so this checks them against schema.org instead |
| **W3C Feed Validator** on `/rss.xml` | the feed (`src/pages/rss.xml.ts`) | Valid, no errors. Pasted as text before release, the one warning `SelfDoesntMatchLocation` is expected: the feed names its live address |

Test the build before release (`pnpm preview`, :4323) and the live site after; the live site only shows a change once it has deployed.
