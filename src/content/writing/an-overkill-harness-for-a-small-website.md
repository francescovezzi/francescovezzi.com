---
title: "An overkill harness for a small website"
date: 2026-12-27
related: ["how-i-built-and-tested-my-website", "this-website-is-open-source"]
excerpt: "The harness and tests that keep my coding agent on track, and the CI that guards the site."
toc: true
---

I [built this website](/writing/how-i-built-and-tested-my-website/) with an AI agent, in a domain I don't know well, frontend development. This post is about the harness that keeps that agent on track, tests included, and the CI for the live site.

## The harness

To keep the agent on track I set up a **harness**, everything around the model that makes it behave as you would expect. It covers what the model knows, what it can do and how its output is checked. That last part is mostly tests.

The agent starts every session without memory of the previous one, so what it needs to know lives in [the repository](https://github.com/francescovezzi/francescovezzi.com), which I [open-sourced](/writing/this-website-is-open-source/). A `CLAUDE.md` file at the root describes the project and points to three documents:
- `decisions.md`: why things are the way they are. It keeps changes consistent and easy to audit, and stops the agent from bringing back design choices I already discarded. Basically, it's a super simple agent memory.
- `spec.md`: what the site must do, which the agent checks its work against
- `testing.md`: my testing philosophy, which puts more weight on end-to-end tests of what visitors see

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

Inside the sandbox, I let the agent do pretty much anything it wants.

:::pullquote
I'd rather let the agent run free in a controlled environment than restrict it in a potentially dangerous one.
:::

The sandbox is a Docker container that runs as a non-root user. I don't give it GitHub authentication, so it can't push to my repository and change the deployed website on its own.

## Test the site, not the code

I have added several layers of checks. Because I don't read most of the code the agent writes, I have put more effort into the testing setup.

I prefer end-to-end (e2e) tests on final behavior rather than many low-level tests of very small units. So the principle behind my test setup is to **test the site, not the code**. A test does what a visitor might do, such as opening a page, clicking a button or pressing a key, and checks what they would see. This way the agent can change how something works under the hood without touching the tests, and if a test fails, something a visitor cares about has probably changed. These are the layers:

- **static checks**: formatter, linters and the type-checker
- **unit tests**: to check that broken posts actually fail the Astro build, also working as documentation for the LLM
- **end-to-end tests** (my favorite layer): on the built site in a real browser, Chromium and WebKit, on desktop and phone-sized screens, covering every page, the head, that it loads under its content security policy without a violation, the theme, the keyboard
- **security headers**: checked in the build and again on the live site
- **golden screenshots**: of one page per layout at several widths, compared pixel by pixel
- **accessibility checks**: with axe on one page per layout, in light and dark, on phone and desktop
- **link check**: every link between my pages, and to a section of a page, must lead somewhere
- **published addresses**: every page on the live site must still exist or have a redirect, so renaming or deleting a post can't break someone else's link

The golden screenshots are also how I review visual changes. Their reference is no longer [the design prototype](/writing/how-i-built-and-tested-my-website/#handing-the-prototype-to-an-agent), but the site itself. If a pixel moves, the test fails and shows me the expected image, the actual one and the difference. I look at them and either accept the new screenshot or ask the agent to fix the change. This lets me keep control of how the site looks without reading all the code.

Nothing strictly enforces the `tests` rule against weakening a test, so I always check the changes to the tests before pushing.

## CI and deployment

For now, the site is serverless: just static files on Cloudflare Workers.

The harness helps the agent get things right, but nothing forces it, or me, to run the tests before shipping. That's CI's job. Some people count CI as part of the harness, but I keep it separate since my agent can't push, and CI doesn't send it any feedback directly.

Pushing to `main` doesn't deploy it directly. CI runs the full checks first, and only if they are green does it move a `release` branch to that commit. Cloudflare deploys from `release`, so a commit that fails the checks never reaches the website.

I had some fun setting up CI. Here is what guards production:

- **secret scan**: a Git pre-push hook stops a leaked key or token before it leaves my computer
- **full checks**: every pull request and push to `main` runs all the layers of checks, in the same Docker image I develop in
- **smoke tests**: the live website is checked after every deploy and once a day
- **external links**: links to other sites are checked after every push to `main` and weekly; they can break without any change of mine, so they never block a deploy
- **weekly run**: the full checks run again from fresh images and with no cache, to catch changes in the environment

My website doesn't need all these layers of checks, this CI or a release branch: they're **overkill**, and I know it. But I like big, complex systems, because they take more design and are more of a challenge. With AI agents, building one as a solo developer is now affordable, so I did.
