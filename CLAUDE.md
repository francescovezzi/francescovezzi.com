# francescovezzi.com

Personal site and blog of Francesco Vezzi: a static Astro 7 site (no adapter, no UI framework, no framework JS on the client) served by Cloudflare Workers static assets.

<!-- Maintainer notes (HTML comments are stripped from Claude's context):
     - Always-true facts only. File-type conventions live in .claude/rules/, the site's spec in docs/spec.md, the test setup in docs/testing.md, lasting decisions in docs/decisions.md.
     - Check what loaded with /context; run /doctor prompt-audit after larger edits. -->

## Docs

- `docs/spec.md`: what the site is and does: the content model and post syntax (§4), components (§5), the client behaviour (§6), head, SEO and feeds (§7), performance (§8), release checks (§12). The copy is final.
- `docs/testing.md`: what a test is for, the test layers, what each guards, golden screenshots, and how to add, rename or delete a post. Read it before touching tests or posts.
- `docs/decisions.md`: why things are built as they are. Read it before undoing one.

## Project structure

```text
src/
  pages/          routes only: load posts with getPosts(), compose layouts and components
  layouts/        page shells (BaseLayout: head, skip link, header, main, footer)
  components/     .astro components by area: site/ (head, header, footer), posts/ (lists, dates and meta, TOC, post body), ui/ (generic: CloudBank, ExternalLink, IconButton, IntroTitle, ListHeader, PageTitle, PillLink, Star, TvMark)
  content/        posts as Markdown (writing/); tags.json (the tags posts may use); schema in src/content.config.ts
  assets/         files processed at build time: images (astro:assets), icons/ (SVG, shared with the Markdown pipeline)
  styles/         global.css (the entry: cascade layers), tokens.css (the design's values), fonts.css, prose.css (post pages)
  scripts/        browser-only modules (theme.js, anchors.ts, clipboard.ts, post-copy.ts, toc.ts)
  lib/            build-time TypeScript: collection.ts (getPosts), content/ (post rules), markdown/ (the pipeline), mark/ (the TV mark, drawn once: its numbers and "fv" outline, its SVG, and the icons made from it), og/ (link-preview cards), satori-tree.ts (the element shape Satori lays out and the fonts it sets, for og/ and mark/), posts.ts, tags.ts (reads the tag list), day.ts (dates for `<time>` and structured data), images.ts (the images structured data points at), redirects.ts and redirects-integration.ts (the `_redirects` check the build runs), seo.ts, sitemap.ts (the sitemap, with each post's `lastmod`)
  site.ts         site constants: name, URL, routes, reserved ids, social image size
  env.d.ts        global types (window.FVTheme)
public/           served as-is: manifest, robots.txt, _headers, _redirects (the OG cards and the icons are generated, see src/lib/og and src/lib/mark)
scripts/          build.ts: what `pnpm build` runs (`astro build`, failing on a warning)
tests/            unit/ and content/ (Node), build/ and e2e/ (the built site), golden/ (frozen fixture site), prod/ (live site), shared/
docs/             spec.md, testing.md, decisions.md
```

- Import with `@/…` (maps to `src/`) instead of climbing out with `../../`. Modules that `astro.config.ts` loads (`src/lib/markdown/`, `src/lib/redirects*.ts`, `src/lib/sitemap.ts`, `src/site.ts`) import each other relatively.
- One component per repeated pattern, owning its markup, scoped styles and script. Props get a typed `Props` (an interface, or a type that extends the root element's attributes).
- Build-time code (`src/lib/`, frontmatter) never touches the DOM. Browser code (`src/scripts/`, `<script>`) never imports build-time modules: it reads what it needs from the markup (`data-*` attributes).
- Pages get posts through `getPosts()`, never `getCollection` directly: it runs the rules across posts and leaves drafts out of the build.

## Environment

- Claude Code runs inside the `dev` container (see README.md): run `pnpm` commands directly.
- The dev server is already running at http://localhost:4321. It is the container's main process: never stop, kill or restart it, or the container and your session go down with it. `pnpm astro dev status` checks it. After a schema change it may need a content resync: a real edit to `src/content.config.ts` triggers one.
- Playwright has Chromium and WebKit. There is no Python.

## Commands

| Command                   | What it does                                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm build`              | Build the site into `dist/`; fails if the build prints a warning (`scripts/build.ts`)                                                                      |
| `pnpm check`              | Prettier check, ESLint, Stylelint and `astro check`                                                                                                        |
| `pnpm test:unit`          | Node tests: what the build refuses, on the frozen posts (`tests/unit`, the many cases of a rule a page shows); the `_headers` invariants (`tests/content`) |
| `pnpm test:e2e`           | Build, then run Playwright against `wrangler dev` on :4322: `build` (no browser) and the browser projects                                                  |
| `pnpm test:golden`        | Build the fixture site (`pnpm build:golden`), then screenshots, the post page's behaviour in four browsers, the feed. Report: `playwright-report/golden`   |
| `pnpm test:golden:update` | The same, rewriting the screenshots that differ. Commit them with the change that caused them                                                              |
| `pnpm links`              | Check the links in `dist/` offline with lychee, fragments included (build first)                                                                           |
| `pnpm links:external`     | Needs the network: check the external links in `dist/` and the README, fragments included (build first); Links runs it on each push to `main` and weekly   |
| `pnpm secrets`            | Scan the commits `HEAD` would publish for secrets with gitleaks, output redacted. Commits, not files: commit first. It needs the whole history in CI       |
| `pnpm verify`             | `check` + `secrets` + `test:unit` + `test:e2e` + `test:golden` + `links`: CI's main step; the pre-push hook runs it, then `test:published`                 |
| `pnpm preview`            | Serve `dist/` with the production headers on :4323 (reachable from the host)                                                                               |
| `pnpm test:stress`        | Build, then the e2e suite on two cores, five times, shuffled, no retries, traces kept: reproduces a flake (docs/testing.md)                                |
| `pnpm test:stress:golden` | The same for the golden suite                                                                                                                              |
| `pnpm test:published`     | Needs the network: the live sitemap's addresses are all pages or redirects (the pre-push hook, and CI on pull requests)                                    |
| `pnpm test:prod`          | Smoke tests against the live site, without `dist/`                                                                                                         |

- Quick loop, no build: `pnpm check` (about 6 s; `pnpm lint`, `pnpm typecheck` and `pnpm format` run one part of it) and `pnpm test:unit` (about 2 s). `test:e2e`, `test:golden` and `verify` build first; the whole of `pnpm verify` takes under a minute in the dev container, so run it as the last step, not in the background.
- One spec in one browser: `pnpm build && pnpm exec playwright test tests/e2e/<file> --project=chromium`. Which browsers a spec runs in is set by its folder (docs/testing.md, Which browsers).
- See a report: `pnpm exec playwright show-report playwright-report/golden --host 0.0.0.0` (http://localhost:9323).
- A hook formats every file you edit with Prettier.
- A change is done when `pnpm verify` passes and `pnpm build` prints no warnings.

## Always

- **Strict CSP with Trusted Types** (`public/_headers`, checked by `tests/content/headers.spec.ts` and the e2e tests): no inline scripts except the JSON-LD data block, no `<style>` elements, no `style=""`, no `data:` URLs, no `innerHTML`-style DOM writes.
- Every page keeps `<html lang="en" translate="no">`, `<meta name="google" content="notranslate">` and `<meta name="build" content={process.env.WORKERS_CI_COMMIT_SHA ?? "local"}>`; `production.yaml` polls for the build meta after each deploy.
- Internal links and asset URLs are root-relative (`/writing/`), because the 404 page renders at any depth.
- Site constants (name, URL, email, social links, job title, routes) live in `src/site.ts`.
- A published post's slug never changes without a redirect in `public/_redirects` (docs/testing.md).
- **Tests test the site, not the code.** A test does what a visitor does on the built site (open, click, press keys, resize) and checks what they see, or checks the message the author reads when the build refuses a post. Before adding one, say what a visitor would see broken without it; a bug starts as a test that reproduces it on the page. The rules for writing tests (what a unit test may check, never naming a post outside `tests/golden`, what to do when a refactor breaks one) are in `.claude/rules/tests.md` and `docs/testing.md`.
- Never weaken lint rules, types, tests or the CSP to make something pass. If a check blocks the change, stop and ask.
- No new dependencies without asking. Approved: `satteri` (pinned to the version `@astrojs/markdown-satteri` resolves), `@fontsource/google-sans`, `@fontsource/jetbrains-mono`, `@fontsource/lora` and `@fontsource/nunito` (the design's fonts: reading and interface text, code, titles, and the wordmark and the “fv” of the TV mark), `satori` (pinned exactly in `package.json`: Astro doesn't use it) and `sharp` (pinned to the version Astro resolves), for the link-preview cards. pnpm installs only versions at least 7 days old.

## Git and deploy

- Pushing to `main` deploys to production (Cloudflare Workers Builds, which runs `astro build` only, not the tests). Don't push to or merge into `main` unless asked, and never run `wrangler deploy`.
- The pre-push hook runs `pnpm verify`, then `pnpm test:published`; never bypass it with `--no-verify`. It tests the files on disk, so it refuses a dirty working tree (untracked files included) or a pushed commit other than `HEAD`: commit, then push.

## Astro 7

Most Astro examples online predate v7. Use the v7 docs at https://docs.astro.build ([routing](https://docs.astro.build/en/guides/routing/), [components](https://docs.astro.build/en/basics/astro-components/), [content collections](https://docs.astro.build/en/guides/content-collections/), [styling](https://docs.astro.build/en/guides/styling/)), and remember:

- Markdown renders with Sätteri; remark and rehype plugins don't run.
- The Rust compiler errors on unclosed tags and passes invalid nesting through: close every element, and never put a block element inside `<p>`.
- `compressHTML: "jsx"` drops whitespace between elements on different lines: keep inline elements that need a space on one line, or write `{" "}`.
- `src/fetch.ts` is reserved; don't create it. Collections use the content layer (`src/content.config.ts`) with Zod 4 from `astro/zod`.
- In a collection schema, `image()` gives the file name, not the image: anything about its size is checked in `src/lib/content/rules.ts`.
