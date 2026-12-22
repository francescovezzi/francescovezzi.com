---
title: "How I built and tested my website"
date: 2026-12-10
updated: 2026-12-22
tags: ["software-engineering", "web"]
excerpt: "How I built my website as a non-frontend engineer."
toc: true
---

My background is robotics and AI. Except for a tiny period in which I explored JavaScript and SvelteKit for a side project, I have almost zero knowledge of frontend engineering and website/app development.

So this is my first time using agentic programming in a domain I am not familiar with.

I [shared the code of this website](https://github.com/francescovezzi/francescovezzi.com) (and wrote about [why](/writing/this-website-is-open-source/)), but code alone is not enough: you must also make it approachable. That's why in this post I go through how the site came together, from the design to the tests that keep it from breaking. If you're wondering why I wanted a website at all, I wrote about it in [Why I built my website](/writing/why-i-built-my-website/).

## Why Astro

I wanted a personal blog website, not an app or anything else fancy; therefore, I thought [Astro](https://astro.build/) was a good fit. No server, no database, just compiled artifacts served to the browser as static files.

The site has no UI framework either, only a bit of JavaScript the browser runs for a few scripts.

## Designing without knowing how

As a non-expert frontend engineer I didn't know how to turn my ideas into code, so this was a perfect occasion to use an LLM agent. To design the website, I used Claude Design. I liked that I had a fast feedback loop between my request and its implementation to iterate and get the expected result.

At the end of the post I will put a list of great websites I have used to get inspiration from ([jump to the list](#websites-that-inspired-me)).

During this phase I dealt with several design concepts I didn't know about but found pretty interesting, since they are part of every interface, such as *visual hierarchy, competition, consistency, spacing, accessibility, readability and deference*.

The output of this design phase is a prototype made of a bunch of files that render HTML pages.

## Build with an LLM agent

I did it in three steps: set up the codebase -> hand the prototype to an agent -> keep the agent on track.

### Setting up the codebase

First of all I created a local codebase where the agent can safely operate inside. I followed sound engineering best practices: a Docker container for dependencies and sandboxing, Astro, and basic CI tools such as a linter, formatter, type-checker, link-checker, gitleaks and Playwright.

Once a minimal *hello, world!* skeleton was in place, it was time to actually implement the prototype code.

### Handing the prototype to an agent

To do that I used an LLM agent. Nothing fancy: no super plugins, no multiple concurrent agents with an orchestrator, no other token-hungry solutions, just a single chat session.

The aim was to make my empty local codebase replicate the prototype's pages and functionalities. Therefore, I relied on a **golden-image** pattern. Basically, the agent takes screenshots of the prototype's rendered HTML pages and makes those the goal of the Astro build.

I left the agent alone to do its job, and I got a real, replicated version of my website.

After the agent completed the job, I executed some test audits and simplified the test scaffolding.

### Keeping the agent on track

The agent starts every session without memory of the previous one, so what it needs to know lives in the repository. A `CLAUDE.md` file at the root describes the project and points to three documents:
- `decisions.md`: so that the agent knows why something is the way it is, which helps with consistency and with auditing changes, so as not to repeat previously discarded design choices. Basically, this file is a super simple agent memory.
- `spec.md`: the specs the agent should make sure are respected and verified
- `testing.md`: containing my testing philosophy, which puts more weight on end-to-end tests of what visitors see

## How I knew it worked

I have added several test layers. Given the way I am using agentic programming the code is not fully under my control, so I have put more effort into the testing setup:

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

I am a solo developer, so I don't really need a super strict system (even though I like them). I rely on:
- a Git pre-push hook
- tests on PRs before merging
- a link check over the built pages
- a check, before every deploy, that each address the live site lists in its sitemap is still a page or has a redirect, so renaming or deleting a post can't break an existing link
- smoke tests on the deployed website, also run daily
- a check on the links to other sites, after every merge to `main` and weekly: they break without any change of mine, so it is a workflow of its own and a flaky server never turns the CI red

The full CI also runs weekly, to catch environment drift (fresh images and no cache).

## Agentic programming in a non-expert domain

I have to admit I had a good time using agentic programming to build this website. I am pretty satisfied with the experience: it was smooth, and the agent followed my lead as expected. I don't know what's happening in the low-level details. This is something I am not used to, but it is the price I am paying for getting fast output. I still think software engineering design skills matter to set up a strong harness and keep control of at least the final website behavior.

## Websites that inspired me

- [jcoffey.dev](https://jcoffey.dev/)
- [joshwcomeau.com](https://www.joshwcomeau.com/)
- [campedersen.com](https://campedersen.com/)
- [cassidoo.co](https://cassidoo.co/)
- [ryanlynch.me](https://ryanlynch.me/)
