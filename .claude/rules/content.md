---
paths:
  - "src/content/**"
---

# Writing posts

Posts are `src/content/writing/<slug>.md`. The frontmatter, the rules the build enforces and the Markdown that is designed are in docs/spec.md §4; adding, renaming and deleting one are in docs/testing.md.

- The text is the author's. Don't rewrite or "improve" prose; change only what you're asked to change.
- Use only the blocks docs/spec.md §4 designs. Ask before using anything else (tables, ordered lists, blockquotes, images, footnotes): it needs design first.
- Escape a colon before a letter or digit in prose (`10\:30`, `localhost\:3000`): any other directive fails the build.
- Links to the site's own pages are root-relative (`/about/`), never the full address.
- A title and an excerpt have length limits, a title may only use characters the link-preview card's font has (Latin letters and common punctuation), and a cover has a minimum size and shape (docs/spec.md §4). The build says what to cut or change.
- Tags are slugs from `src/content/tags.json` (`robotics`, `reinforcement-learning`), never free text. A topic the list lacks is a new line there (slug and label): add it when a post needs it, and keep the list short, because "Keep reading" ranks posts by the tags they share.
- Hold a post back with `draft: true`, never a future date.
- `toc: true` gives a post "On this page" in the right track. Without it the post has no right track, so from 1024px its title block and column are centred in the frame (the text stays left-aligned); below 1024px every post is the same one column. It needs at least one `##` section.
- `updated` (YYYY-MM-DD, later than `date`) is shown on the post and sent to search engines as the day of the last change. Set it only for a substantive revision (new or corrected content), never for a typo, a restyle or a redeploy: a date bumped to look fresh is a signal search engines learn to distrust.
- Never rename or delete a published post without a redirect in `public/_redirects` (both spellings, with and without the trailing slash); `astro build` checks the file. Delete its cover with it: its link-preview card is generated, so it goes by itself.
