---
paths:
  - "src/lib/markdown/**"
  - "src/lib/content/**"
  - "src/lib/{collection,posts,tags,day}.ts"
  - "src/content.config.ts"
  - "src/pages/rss.xml.ts"
  - "astro.config.*"
---

# Markdown pipeline, post data, feed

Reference: docs/spec.md §4 (content model, syntax, pipeline, derived values) and §7 (feed); why: the Build and content section of docs/decisions.md.

- Astro 7 renders Markdown with Sätteri: remark, rehype and unified plugins don't run. Plugins are Sätteri mdast/hast visitor objects (`defineMdastPlugin` / `defineHastPlugin` from `satteri`; [guide](https://satteri.bruits.org/docs/plugins/), [API](https://satteri.bruits.org/docs/plugin-api/)). To emit an element, replace the visited node with a custom node carrying `data.hName` and `data.hProperties`. A plugin that keeps state per document is a factory: Sätteri calls it once per document.
- Icons in the Markdown output come from `src/assets/icons/`, the same files the components import.
- The feed renders a post's Markdown source (`postBody(post)`) with `renderFeedHtml` (`src/lib/markdown/feed.ts`), never `entry.rendered.html`, which carries the site chrome. An update moves the feed's `lastBuildDate`, never an item's `pubDate` or guid (docs/spec.md §7).
- Throw on anything undesigned, naming file, line and column. A new rule gets a case in `tests/unit/post-markdown.spec.ts`, which checks the message the author reads (docs/testing.md).
- Pure logic stays out of modules that import Astro's runtime (`astro:content`, `astro:assets`; type-only imports are fine): the unit tests of the build's refusals load it without Astro. `rules.ts` is pure: the build passes in what it reads from disk. A schema sees an image as a file name, so anything about its size is checked in `rules.ts`. A new rule gets a case in `tests/unit/post-rules.spec.ts` or `post-frontmatter.spec.ts`, again on the message. Test a rule through what it makes visible (the message, the order or label a page shows), never through the helper's own shape.
