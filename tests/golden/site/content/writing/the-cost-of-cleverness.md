---
title: "The cost of cleverness"
date: 2026-05-18
tags: ["software-engineering"]
excerpt: "Why the most maintainable code I have written is also the most boring — and how to resist the constant pull toward premature abstraction."
---

The most maintainable code I have written is also the most boring. It has few abstractions, no clever metaprogramming, and almost nothing a reviewer has to puzzle over. It is also the code I never get paged about.

## Cleverness is a loan

Every clever abstraction is borrowed time. It saves you keystrokes today and charges interest every time someone — usually you, six months later — has to reconstruct what it does. The interest compounds fastest precisely in the systems that run unattended.

The discipline is not to avoid abstraction but to delay it. Write the dumb version three times before you generalize, because by the third time you finally know what the abstraction should have been.

:::pullquote
Premature abstraction is just premature optimization wearing a nicer coat.
:::

Boring code is a feature. It is legible at 3am, it survives the author leaving, and it almost never surprises you. In a robot that has to run in the real world, no surprises is the highest praise I can give a piece of software.
