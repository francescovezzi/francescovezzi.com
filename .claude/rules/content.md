---
paths:
  - "src/content/**"
---

# Writing posts

Reference: docs/spec.md §4 (the frontmatter, the rules across posts and the Markdown that is designed; the build refuses the rest and says what to change) and docs/testing.md, Posts (adding, renaming and deleting one).

- The text is the author's. Don't rewrite or "improve" prose; change only what you're asked to change.
- Use only the blocks docs/spec.md §4 designs. Ask before using anything else (tables, ordered lists, blockquotes, images, footnotes): it needs design first.
- Tags are slugs from `src/content/tags.json` (`robotics`, `reinforcement-learning`), never free text. A topic the list lacks is a new line there (slug and label): add it when a post needs it, and keep the list short, because "Keep reading" ranks posts by the tags they share.
- Hold a post back with `draft: true`, never a future date.
- `toc: true` is the post's choice, and it also picks the layout: without it the post is centred from 1024px.
- `updated` is shown on the post and sent to search engines as the day of the last change. Set it only for a substantive revision (new or corrected content), never for a typo, a restyle or a redeploy: a date bumped to look fresh is a signal search engines learn to distrust.
- Never rename or delete a published post without a redirect in `public/_redirects` (both spellings, with and without the trailing slash); `astro build` checks the file. Delete its cover with it: its link-preview card is generated, so it goes by itself.
