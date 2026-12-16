---
title: "How I built and tested my website"
date: 2026-12-10
updated: 2026-12-16
tags: ["software-engineering", "web"]
excerpt: "How I built my website as a non-frontend engineer."
toc: true
---

My background is robotics and AI. Except for a tiny period in which I explored JavaScript and SvelteKit for a side project, I have almost zero knowledge of frontend engineering and website/app development.

So this is the first time for me using agentic programming in a domain I am not familiar with.

In this post I go through how the site came together, from the design to the tests that keep it from breaking, and I close with the websites that inspired me. If you're wondering why I wanted a website at all, I wrote about it in [Why I built my website](/writing/why-i-built-my-website/).

## Why Astro

I wanted a personal blog website, not an app or anything else fancy; therefore, I thought [Astro](https://astro.build/) was a good fit. No server, no database, just compiled artifacts served to the browser as static files.

The site has no UI framework either, only a bit of JavaScript the browser runs for a few scripts.

## Designing without knowing how

For designing the website I leveraged Claude Design, which has now converged into [Claude Artifacts](https://claude.com/features/artifacts). As a non-expert frontend engineer I didn't know how to realize my ideas through code, so this was a perfect occasion to use an LLM agent. What I liked is that I had a fast feedback loop between my request and its implementation to iterate and get the expected result.

At the end of the post I will put a list of great websites I have used to get inspiration from ([jump to the list](#websites-that-inspired-me)).

During this phase I dealt with several design concepts that I had ignored but found pretty interesting, since they are part of all the UI's devices, such as *visual hierarchy, competition, consistency, spacing, accessibility, readability and deference*.

The output of this design phase is a prototype made of a bunch of files that render html pages.

## Build with a LLM agent

I did it in three steps: set up the codebase -> hand prototype to an agent -> keep the agent on track.

### Setting up the codebase

First of all I created a local codebase where the agent can safely operate inside. I followed sound engineering best practices: a Docker container for dependencies and sandboxing, Astro, and basic CI tools such as a linter, formatter, type-checker, link-checker and Playwright.

Once a minimal *hello, world!* skeleton was in place, it was time to actually implement the prototype code.

### Handing prototype to an agent

To do that I used an LLM agent. Nothing fancy: no super plugins, no multiple parallel concurrent agents with an orchestrator, no other token-hungry solutions, just a simple single session with prompt chat.

The aim was to make my empty local codebase replicate the prototype's pages and functionalities. Therefore, I relied on a **golden-image** pattern. Basically, the agent takes screenshots of the prototype's rendered HTML pages and makes those the goal of the Astro build.

I left the agent alone to do its job, and I got a real, replicated version of my website.

After the agent completed the job, I executed some test audits and simplified the test scaffolding.

### Keeping the agent on track

The agent starts every session without memory of the previous one, so what it needs to know lives in the repository. A `CLAUDE.md` file at the root describes the project and points to three documents:
- `decisions.md`: so that the agent knows why something is the way it is, which helps with consistency and with auditing changes, so as not to repeat previously discarded design choices. Basically, this file is a super simple agent memory.
- `spec.md`: the specs the agent should make sure are respected and verified
- `testing.md`: containing my testing philosophy, which pushes more on e2e and final behavior tests

## How I knew it worked

I have added several test layers. Given the way I am using agentic programming the code is not full under my control, so I have put more effort into the testing setup:

- **static checks**: formatter, linters and the type-checker
- **unit tests** to check that broken posts actually fail the Astro build, also working as documentation for the LLM
- **end-to-end tests** on the built site in a real browser, Chromium and WebKit, on desktop and phone-sized screens: every page, the head, that it loads under its content security policy without a violation, the theme, the keyboard (my favorite layer)
- **security headers**, checked in the build and again on the live site
- **golden screenshots**, compared pixel by pixel, of one page per layout at several widths
- **accessibility checks** with axe on every page, in light and dark, on phone and desktop

## Shipping it

### Deploying

At the moment I go serverless with Cloudflare, with an automatic workflow tied to my GitHub repository.

Pushing to `main` deploys the site as static files on Cloudflare Workers.

### CI

I am a solo developer, so I don't really need a super strict system (even if I like those). I rely on:
- git pre-push hook
- tests on PRs before merging
- a link check over the built pages
- a check, before every deploy, that each address the live site lists in its sitemap is still a page or has a redirect, so renaming or deleting a post can't break an existing link
- smoke tests on the deployed website, also run daily
- a check on the links to other sites, after every merge to `main` and weekly: they break without any change of mine, so it is a workflow of its own and a flaky server never turns the CI red

The full CI also runs weekly, to catch environment drift (fresh images and no cache).

## What's next

- **Images and video.** There is no place for them yet, whether in a post or, for example, on the home page. Making room means a small redesign, plus new golden screenshots and tests.
- **Self-hosting.** Because I like owning and controlling the stack, and I would learn something new. This site alone doesn't justify it yet.

## Websites that inspired me

- [jcoffey.dev](https://jcoffey.dev/)
- [joshwcomeau.com](https://www.joshwcomeau.com/)
- [campedersen.com](https://campedersen.com/)
- [cassidoo.co](https://cassidoo.co/)
- [ryanlynch.me](https://ryanlynch.me/)
