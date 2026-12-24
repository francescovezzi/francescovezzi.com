---
title: "How I built and tested my website"
date: 2026-12-10
updated: 2026-12-23
related: ["this-website-is-open-source", "why-i-built-my-website"]
excerpt: "How I built my website with an AI agent as a non-frontend engineer, and the harness, tests and CI that kept it on track."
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

To keep the agent on track I set up a **harness**, everything around the model that makes it behave as you would expect. It covers what the model knows, what it can do and how its output is checked.

The agent starts every session without memory of the previous one, so what it needs to know lives in the repository. A `CLAUDE.md` file at the root describes the project and points to three documents:
- `decisions.md`: so that the agent knows why something is the way it is, which helps with consistency and with auditing changes, so as not to repeat previously discarded design choices. Basically, this file is a super simple agent memory.
- `spec.md`: the specs the agent should make sure are respected and verified
- `testing.md`: containing my testing philosophy, which puts more weight on end-to-end tests of what visitors see

### Rules and skills

The agent's context is limited, so it shouldn't load everything at once. A **rule** is a set of constraints tied to some files. It lives in `.claude/rules/` and is loaded only when the agent works on those files. I have five:
- `content`: the text is mine, so the agent doesn't rewrite it unless I ask
- `markdown`: how posts are processed, and what makes the build fail
- `styles`: design values and CSS conventions, with no inline styles
- `client-scripts`: keep the JavaScript small and safe
- `tests`: test what a visitor sees, and never weaken a test to make it pass

A **skill** is a procedure tied to a task. It lives in `.claude/skills/` and is loaded only when the task calls for it. I have two:
- `review-post`: I'm not a native English speaker, so it checks the logic and structure of a post first, then the language, and it doesn't edit anything unless I ask.
- `manual-checks`: Lighthouse, structured data and feed validation. They need the network and sometimes a human, so I run them by hand before a release.

### Letting the agent run free

Inside the sandbox, I let the agent do pretty much anything it wants. The sandbox is a Docker container that runs as a non-root user. I don't give it GitHub authentication, so it can't push to my repository and change the deployed website on its own.

:::pullquote
I'd rather let the agent run free in a controlled environment than restrict it in a potentially dangerous one.
:::

## How I knew it worked

I have added several test layers. Given the way I am using agentic programming, the code is not fully under my control, so I have put more effort into the testing setup. It's more than a site like this needs, and as a solo developer it would be too much of a burden, but with agentic programming it's now affordable.

I prefer end-to-end (e2e) tests on final behavior rather than many low-level tests of very small units. So the principle behind my test setup is to **test the site, not the code**. A test does what a visitor might do, such as opening a page, clicking a button or pressing a key, and checks what they would see. This way the agent can change how something works under the hood without touching the tests, and if a test fails, something a visitor cares about has probably changed. These are the layers:

- **static checks**: formatter, linters and the type-checker
- **unit tests**: to check that broken posts actually fail the Astro build, also working as documentation for the LLM
- **end-to-end tests**: on the built site in a real browser, Chromium and WebKit, on desktop and phone-sized screens, covering every page, the head, that it loads under its content security policy without a violation, the theme, the keyboard (my favorite layer)
- **security headers**: checked in the build and again on the live site
- **golden screenshots**: compared pixel by pixel, of one page per layout at several widths
- **accessibility checks**: with axe on every page, in light and dark, on phone and desktop
- **link check**: every link between my pages, and to a section of a page, must lead somewhere
- **published addresses**: every page on the live site must still exist or have a redirect, so renaming or deleting a post can't break someone else's link

The golden screenshots are also how I review visual changes. If a pixel moves, the test fails and shows me the expected image, the actual one and the difference. I look at them and either accept the new screenshot or ask the agent to fix the change. This lets me keep control of how the site looks without reading all the code.

Nothing strictly enforces the `tests` rule against weakening a test, so I always check the changes to the tests before pushing.

## Shipping it

### Deploying

At the moment I go serverless with Cloudflare: the site is just static files on Cloudflare Workers.

Pushing to `main` doesn't deploy it directly. CI runs the full checks first, and only if they are green does it move a `release` branch to that commit. Cloudflare deploys from `release`, so a commit that fails the checks never reaches the website. Once the new version is live, the smoke tests run against the real site. The same push also starts a separate workflow that checks the links to other sites, without blocking the deploy.

### CI

I had some fun setting it up. Here is what guards production:

- **secret scan**: a Git pre-push hook stops a leaked key or token before it leaves my computer
- **full checks**: every pull request and push to `main` runs all the test layers, in the same Docker image I develop in
- **smoke tests**: the live website is checked after every deploy and once a day
- **external links**: links to other sites are checked after every push to `main` and weekly; they can break without any change of mine, so they never block a deploy
- **weekly run**: the full checks run again from fresh images and with no cache, to catch changes in the environment

:::pullquote
For a one-person website, all these test layers, the CI and the release branch are overkill, and I know it. But I like complex systems that scale and keep complexity under control, like the ones in big companies, so I built one here too.
:::

## Agentic programming in a non-expert domain

I have to admit I had a good time using agentic programming to build this website. I am pretty satisfied with the experience: it was smooth, and the agent followed my lead as expected. I don't know what's happening in the low-level details. This is something I am not used to, but it is the price I am paying for getting fast output. I still think software engineering design skills matter to set up a strong harness and keep control of at least the final website behavior.

## Websites that inspired me

- [jcoffey.dev](https://jcoffey.dev/)
- [joshwcomeau.com](https://www.joshwcomeau.com/)
- [campedersen.com](https://campedersen.com/)
- [cassidoo.co](https://cassidoo.co/)
- [ryanlynch.me](https://ryanlynch.me/)
