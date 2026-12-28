# francescovezzi.com

[![CI](https://github.com/francescovezzi/francescovezzi.com/actions/workflows/ci.yaml/badge.svg)](https://github.com/francescovezzi/francescovezzi.com/actions/workflows/ci.yaml)
[![Production](https://github.com/francescovezzi/francescovezzi.com/actions/workflows/production.yaml/badge.svg)](https://github.com/francescovezzi/francescovezzi.com/actions/workflows/production.yaml)
[![Links](https://github.com/francescovezzi/francescovezzi.com/actions/workflows/links.yaml/badge.svg)](https://github.com/francescovezzi/francescovezzi.com/actions/workflows/links.yaml)

The source of [francescovezzi.com](https://francescovezzi.com), my personal website and blog where I mainly talk about physical AI, reinforcement learning and software engineering.

It's a static site built with [Astro](https://astro.build): no UI framework, a few kilobytes of JavaScript, and a strict Content Security Policy. I'm a robotics and ML engineer, not a frontend one, so I built it with an AI coding agent and put my effort into the specs, docs and tests that keep it correct. The code, the tests, the CI and those docs are all here, and [How I built my website](https://francescovezzi.com/writing/how-i-built-and-tested-my-website/) tells the story, while [An overkill harness for a small website](https://francescovezzi.com/writing/an-overkill-harness-for-a-small-website/) covers how I keep the agent on track.

This is my site, not a theme or a starter. But the code is MIT: read it, borrow from it, or fork it and make your own (see [Make it your own](#make-it-your-own)). What's personal to me, such as my name, the posts, the portrait and the TV mark, isn't covered by that license (see [License](#license)).

## What's inside

- **Static, with almost no JavaScript.** Every page is plain HTML. The only client code is the light/dark toggle, the copy buttons and the table of contents, and a test keeps the total under a byte budget.
- **Posts are Markdown, and the build is strict about them.** Frontmatter and syntax are checked, and a mistake fails the build with the file, line and column, so a broken post can't deploy.
- **A strict CSP with Trusted Types.** No inline scripts or styles. `public/_headers` sets the policy and tests hold it.
- **Link-preview cards and icons drawn at build time.** One drawing of the TV mark, plus Satori and sharp, makes every Open Graph card, favicon and app icon.
- **SEO and feeds.** Structured data, canonical and social tags, a sitemap, and an RSS feed with the full text of each post.
- **Accessible, in light and dark.** The colors pass WCAG 2.2 AA in both appearances, and axe checks every page.
- **Tests that look at the site, not the code.** I have several testing layers. I prefer e2e and final behavior tests. My test specs and philosophy are in [`docs/testing.md`](docs/testing.md).

## Getting started

The only requirement is [Docker](https://www.docker.com/): Node, pnpm and the test browsers all run in the dev container (`Dockerfile`, `compose.yaml`).

```bash
docker compose build                      # build the dev image
docker compose run --rm dev pnpm install  # first time only; also enables the pre-push hook
docker compose up -d                      # dev server at http://localhost:4321
docker compose exec dev bash              # a shell inside the container, to run pnpm commands
```

Docker is used only for development: the site is built into static files (`dist/`). The image also has Claude Code installed, for the AI-assisted workflow that `CLAUDE.md` and `.claude/` set up. It's optional, used only for development.

## Commands

Run inside the container:

```bash
pnpm build    # build the site into dist/
pnpm verify   # the full check CI runs: lint, types, a secret scan, every test, the link check and the live sitemap
```

Every command is in `package.json`, and `CLAUDE.md` says what each does. `docker compose run --rm ci` runs `pnpm verify` the way GitHub Actions does.

## Project layout

`src/` is the site (pages, components, the posts in `src/content/writing/`, the build-time code in `src/lib/`), `tests/` its tests and `docs/` its docs. `CLAUDE.md` has the full map of the code and the rules it follows.

## Make it your own

If you fork this, here is what is mine or tied to my domain:

- **Who you are**: `src/site.ts` (name, URL, email, profiles, the repository the footer links to).
- **What you say**: my posts in `src/content/writing/` (`docs/testing.md` says how to add one), the Home and About copy in `src/pages/`, and the portrait `src/assets/portrait.jpg`.
- **Your mark**: `src/lib/mark/tv.ts` is the one file that draws the TV mark. The footer, the link-preview cards and the icons read it.
- **Where it's served**: `wrangler.jsonc`, `public/robots.txt` and `public/site.webmanifest`. `public/_headers` and `public/_redirects` are in [Cloudflare's format](https://developers.cloudflare.com/workers/static-assets/), so another host needs the same headers set its own way.
- **Checks against the live site**: `pnpm test:published` (the last step of `pnpm verify`) compares your build with the sitemap at `SITE.url`, so it needs your site to be up. The Production workflow runs only in this repository (see its `if:`). A few e2e tests check my details, and `pnpm test:e2e` will tell you which.

## Docs

- [`docs/spec.md`](docs/spec.md): what the site is and does: content model, components, client behavior, head and SEO.
- [`docs/testing.md`](docs/testing.md): what a test is for, the test layers, and how to add, rename or delete a post.
- [`docs/decisions.md`](docs/decisions.md): why things are built as they are.
- [`CLAUDE.md`](CLAUDE.md) and [`.claude/`](.claude/): the instructions my coding agent reads each session. They are public too.

## CI and deploy

GitHub Actions (`.github/workflows/`) runs `pnpm verify` in the same Docker image on pull requests, on every push to `main` and weekly. When it passes on `main`, CI moves the `release` branch to that commit, Cloudflare Workers Builds deploys it, and the live site is smoke-tested (only in this repository), which also happens daily. Another workflow checks external links after each push to `main` and weekly. Cloudflare builds with `astro build` alone, so the rules about posts are enforced in the build itself (`docs/testing.md`). In a fork, set Cloudflare's production branch to `release`.

## Contributing

This is a personal site, so I don't expect pull requests. Bug reports, accessibility problems and typos are welcome as [issues](https://github.com/francescovezzi/francescovezzi.com/issues). A redesign or a new feature belongs in your own fork, which is what the license is for.

For a security problem, please use GitHub's private vulnerability reporting (the repository's **Security** tab) instead of a public issue.

## License

The code is open source under the [MIT license](LICENSE): use it, change it, learn from it. All I ask is that you take out everything that is personally mine. These are © Francesco Vezzi, all rights reserved, so please replace them with your own, and nobody will mistake your site for mine:

- my name and details (`src/site.ts`)
- the posts (`src/content/writing/`)
- the portrait (`src/assets/portrait.jpg`)
- the TV mark (`src/lib/mark/tv.ts`)

If this site was useful to you, I'd be glad if you cited or linked me, or just told me about it (my email is on [francescovezzi.com](https://francescovezzi.com)). It would make me happy :)

### Third-party

Icons: Phosphor (mail, GitHub, LinkedIn) and Feather (the link icon), both MIT, with their notices in `src/assets/icons/`. Fonts: Google Sans, JetBrains Mono, Lora and Nunito, under the SIL Open Font License 1.1, installed from Fontsource.
