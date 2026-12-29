# francescovezzi.com

Personal site and blog of Francesco Vezzi: a static Astro 7 site (no adapter, no UI framework, no framework JS on the client) served by Cloudflare Workers static assets.

<!-- Maintainer notes (HTML comments are stripped from Claude's context):
     - Always-true facts only. File-type conventions live in .claude/rules/, the site's spec in docs/spec.md, the test setup in docs/testing.md, lasting decisions in docs/decisions.md.
     - Prose is for what no tool enforces: ESLint, Stylelint and the tests already say what they refuse.
     - Check what loaded with /context; run /doctor prompt-audit after larger edits. -->

## Docs

- `docs/spec.md`: what the site is and does: the content model and post syntax (§4), components (§5), the client behaviour (§6), head, SEO and feeds (§7), performance (§8), release checks (§12). The copy is final.
- `docs/testing.md`: what a test is for, the test layers, what each guards, golden screenshots. Read "What a test is for" before touching tests; "Posts" says how to add, rename or delete a post.
- `docs/decisions.md`: why things are built as they are. Sectioned by area (`grep -nE '^#{2,3} ' docs/decisions.md`): read the section you are touching before undoing a decision, not the whole file. Entries are cited by their bold lead.

## Project structure

```text
src/
  pages/          routes only: load posts with getPosts(), compose layouts and components
  layouts/        page shells (BaseLayout: head, skip link, header, main, footer)
  components/     .astro components: site/ (head, header, footer), posts/ (lists, dates, TOC, post body), ui/ (generic pieces)
  content/        posts as Markdown (writing/); schema in src/content.config.ts
  assets/         processed at build time: images (astro:assets: covers/, and posts/<slug>/ for a post's figures), icons/ (SVG, shared with the Markdown pipeline)
  styles/         global.css (the entry: cascade layers), tokens.css (the design's values), fonts.css, prose.css (post pages)
  scripts/        browser-only modules (theme.js, toc.ts, copy and anchor helpers)
  lib/            build-time TypeScript: collection.ts (getPosts), content/ (post rules), markdown/ (the pipeline), mark/ (the TV mark, drawn once; the icons come from it), og/ (link-preview cards), satori-tree.ts (shared by og/ and mark/), figure-images.ts (the image files behind a post's figures), seo.ts, sitemap.ts, redirects*.ts (the `_redirects` check the build runs), unused-pictures.ts (drops the pictures no page uses from the build)
  site.ts         site constants: name, URL, routes, reserved ids, social image size
  env.d.ts        global types (window.FVTheme)
public/           served as-is: manifest, robots.txt, _headers, _redirects (the OG cards and the icons are generated, see src/lib/og and src/lib/mark)
scripts/          build.ts: what `pnpm build` runs (`astro build`, failing on a warning)
tests/            unit/ and content/ (Node), build/ and e2e/ (the built site), golden/ (frozen fixture site), prod/ (live site), shared/
docs/             spec.md, testing.md, decisions.md
```

- Import with `@/…` (maps to `src/`) instead of climbing out with `../../`. Modules that `astro.config.ts` loads (`src/lib/markdown/`, `src/lib/redirects*.ts`, `src/lib/sitemap.ts`, `src/lib/unused-pictures.ts`, `src/site.ts`) import each other relatively.
- One component per repeated pattern, owning its markup, scoped styles and script. Props get a typed `Props` (an interface, or a type that extends the root element's attributes).
- Build-time code (`src/lib/`, frontmatter) never touches the DOM. Browser code (`src/scripts/`, `<script>`) never imports build-time modules: it reads what it needs from the markup (`data-*` attributes).
- Pages get posts through `getPosts()`, never `getCollection` directly: it runs the rules across posts and leaves drafts out of the build.

## Environment

- Claude Code runs inside the `dev` container (see README.md): run `pnpm` commands directly.
- The dev server is already running at http://localhost:4321. It is the container's main process: never stop, kill or restart it, or the container and your session go down with it. `pnpm astro dev status` checks it. After a schema change it may need a content resync: a real edit to `src/content.config.ts` triggers one.
- Playwright has Chromium and WebKit. There is no Python.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm build` | Build the site into `dist/`; fails if the build prints a warning (`scripts/build.ts`) |
| `pnpm check` | Prettier check, ESLint, Stylelint and `astro check` |
| `pnpm test:unit` | Node tests: what the build refuses, on the frozen posts (`tests/unit`, the many cases of a rule a page shows); the `_headers` invariants (`tests/content`) |
| `pnpm test:e2e` | Build, then run Playwright against `wrangler dev` on :4322: `build` (no browser) and the browser projects |
| `pnpm test:golden` | Build the fixture site (`pnpm build:golden`), then screenshots, the post page's behaviour in four browsers, the feed. Report: `playwright-report/golden` |
| `pnpm test:golden:update` | The same, rewriting the screenshots that differ. Commit them with the change that caused them |
| `pnpm links` | Check the links in `dist/` offline with lychee, fragments included (build first) |
| `pnpm secrets` | Scan the commits `HEAD` would publish for secrets with gitleaks, output redacted. Commits, not files: commit first |
| `pnpm verify` | `check` + `secrets` + `test:unit` + `test:e2e` + `test:golden` + `links` + `test:published` (needs the live site): what CI runs |
| `pnpm preview` | Serve `dist/` with the production headers on :4323 (reachable from the host) |

- Quick loop, no build: `pnpm check` (`pnpm lint`, `pnpm typecheck` and `pnpm format` run one part of it) and `pnpm test:unit`. `test:e2e`, `test:golden` and `verify` build first; run `verify` as the last step, not in the background.
- One spec in one browser: `pnpm build && pnpm exec playwright test tests/e2e/<file> --project=chromium`. Which browsers a spec runs in is set by its folder (docs/testing.md, Which browsers).
- See a report: `pnpm exec playwright show-report playwright-report/golden --host 0.0.0.0` (http://localhost:9323).
- Not for the quick loop: `test:stress` and `test:stress:golden` (reproduce a flake) and the network checks `test:published` (`verify` ends with it), `test:prod` and `links:external` (docs/testing.md).
- A hook formats every file you edit with Prettier.
- A change is done when `pnpm verify` passes and `pnpm build` prints no warnings.

## Always

- **Strict CSP with Trusted Types** (`public/_headers`, checked by `tests/content/headers.spec.ts` and the e2e tests): in what the site ships, no inline scripts except the JSON-LD data block, no `<style>` elements, no `style=""`, no `data:` URLs, no `innerHTML`-style DOM writes.
- Every page keeps `<html lang="en" translate="no">`, `<meta name="google" content="notranslate">` and `<meta name="build" content={process.env.WORKERS_CI_COMMIT_SHA ?? "local"}>`; `production.yaml` polls for the build meta after each deploy.
- Site constants (name, URL, email, social links, job title, routes) live in `src/site.ts`. Internal links and asset URLs are root-relative, because the 404 page renders at any depth; a route comes from `ROUTES`, not a literal.
- A published post's slug never changes without a redirect in `public/_redirects` (docs/testing.md, Posts).
- **Tests test the site, not the code.** A test does what a visitor does on the built site and checks what they see, or checks the message the author reads when the build refuses a post. Before adding one, say what a visitor would see broken without it; a bug starts as a test that reproduces it on the page. The rules for writing tests are in `.claude/rules/tests.md`, the reasoning in `docs/testing.md`.
- Never weaken lint rules, types, tests or the CSP to make something pass. If a check blocks the change, stop and ask.
- No new dependencies without asking. Approved: `satteri` (pinned to the version `@astrojs/markdown-satteri` resolves); the design's fonts `@fontsource/google-sans`, `@fontsource/jetbrains-mono`, `@fontsource/lora` and `@fontsource/nunito`; and, for the link-preview cards, `satori` (pinned exactly: Astro doesn't use it) and `sharp` (pinned to the version Astro resolves). pnpm installs only versions at least 7 days old.

## Git and deploy

- Pushing to `main` releases to production: once CI passes, it moves the `release` branch, which Cloudflare Workers Builds deploys (`astro build` only). Don't push to or merge into `main` unless asked, never push to `release` (only CI does), and never run `wrangler deploy`.
- The pre-push hook only scans the pushed commits for secrets (gitleaks); never bypass it with `--no-verify`. The tests run in CI, after the push: run `pnpm verify` before committing.

## Astro 7

Most Astro examples online predate v7. Use the v7 docs at https://docs.astro.build ([routing](https://docs.astro.build/en/guides/routing/), [components](https://docs.astro.build/en/basics/astro-components/), [content collections](https://docs.astro.build/en/guides/content-collections/), [styling](https://docs.astro.build/en/guides/styling/)), and remember:

- Markdown renders with Sätteri; remark and rehype plugins don't run.
- The Rust compiler errors on unclosed tags and passes invalid nesting through: close every element, and never put a block element inside `<p>`.
- `compressHTML` defaults to `"jsx"` in v7: it drops whitespace between elements on different lines. Keep inline elements that need a space on one line, or write `{" "}`.
- `src/fetch.ts` is reserved; don't create it. Collections use the content layer (`src/content.config.ts`) with Zod 4 from `astro/zod`.
- In a collection schema, `image()` gives the file name, not the image: anything about its size is checked in `src/lib/content/rules.ts`.
