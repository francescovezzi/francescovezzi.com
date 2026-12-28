---
title: "How I built my website"
date: 2026-12-10
updated: 2026-12-27
related: ["an-overkill-harness-for-a-small-website", "why-i-built-my-website"]
excerpt: "How I designed and built my website with an AI agent, as a non-frontend engineer."
toc: true
---

My background is robotics and AI. Except for a tiny period in which I explored JavaScript and SvelteKit for a side project, I have almost zero knowledge of frontend engineering and website/app development.

So this is my first time using agentic programming in a domain I am not familiar with.

I [shared the code of this website](https://github.com/francescovezzi/francescovezzi.com) (and wrote about [why](/writing/this-website-is-open-source/)), but code alone is not enough: you must also make it approachable. That's why in this post I go through how the site came together, from the design to the build. If you're wondering why I wanted a website at all, I wrote about it in [Why I built my website](/writing/why-i-built-my-website/).

## Why Astro

I wanted a personal blog website, not an app or anything else fancy; therefore, I thought [Astro](https://astro.build/) was a good fit. No server, no database, just compiled artifacts served to the browser as static files.

The site has no UI framework either, only a few small scripts that run in the browser.

## Designing without knowing how

As a non-expert frontend engineer I didn't know how to turn my ideas into code, so this was a perfect occasion to use an LLM agent. To design the website, I used Claude Design. I liked that I had a fast feedback loop between my request and its implementation to iterate and get the expected result.

At first, I asked the agent to follow web design best practices, but the result had no personality and the website looked basically the same as hundreds of other personal websites. So I looked at [other websites](#websites-that-inspired-me) for inspiration, found my theme (a friendly alien TV in the night sky) and steered the design toward something with more character, something that reflects my ideas and that I actually like. Once I had the theme, I personalized the header, the footer, the [404 page](/404.html) and other small things.

During this phase I dealt with several design concepts I didn't know about but found pretty interesting, since they are part of every interface, such as *visual hierarchy, competition, consistency, spacing, accessibility, readability and deference*.

The output of this design phase is a prototype made of a bunch of files that render HTML pages.

## Build with an LLM agent

I did it in two steps: set up the codebase, then hand the prototype to an agent. Keeping the agent on track is covered in a [dedicated post](/writing/an-overkill-harness-for-a-small-website/).

### Setting up the codebase

First of all I created a local codebase where the agent can safely operate inside. I followed sound engineering best practices: a Docker container for dependencies and sandboxing, Astro, and basic development tools such as a linter, formatter, type-checker, link-checker, gitleaks and Playwright.

Once a minimal *hello, world!* skeleton and the test commands were in place, it was time to actually implement the prototype.

### Handing the prototype to an agent

To implement it, I used an LLM agent. Nothing fancy: no super plugins, no multiple concurrent agents with an orchestrator, no other token-hungry solutions, just a single chat session.

The aim was to make my empty local codebase replicate the prototype's pages and functionalities. Therefore, I relied on a **golden-image** pattern. Basically, the agent takes screenshots of the prototype's rendered HTML pages and makes those the goal of the Astro build. It could compare its own result with them, fix the differences and try again until they matched.

:::pullquote
I gave the agent eyes.
:::

I left the agent to iterate on its own, and I got a working version of the prototype. Screenshots only show how pages look, though, so before committing I checked by hand that the site behaved well, too.

## Agentic programming in a non-expert domain

I have to admit I had a good time using agentic programming to build this website. I am pretty satisfied with the experience: it was smooth, and the agent followed my lead as expected. I don't know what's happening in the low-level details. This is something I am not used to, but it is the price I am paying for getting fast output. I still think software engineering design skills matter for setting up a strong [harness](/writing/an-overkill-harness-for-a-small-website/) (everything around the model that guides and checks it) and keeping control of at least how the final website behaves.

## Websites that inspired me

- [jcoffey.dev](https://jcoffey.dev/)
- [joshwcomeau.com](https://www.joshwcomeau.com/)
- [campedersen.com](https://campedersen.com/)
- [cassidoo.co](https://cassidoo.co/)
- [ryanlynch.me](https://ryanlynch.me/)
