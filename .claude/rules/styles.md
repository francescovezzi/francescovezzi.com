---
paths:
  - "src/**/*.{astro,css}"
---

# Styles

Reference: docs/spec.md §5 (components and the spacing contract) and the Styles section of docs/decisions.md (cascade layers, the centred post, focus rings, Astro hazards). The look is pinned pixel by pixel by `pnpm test:golden`: a change that moves a pixel shows as a screenshot diff, which you review and accept with `pnpm test:golden:update`, committing the images with the change.

## Where styles live

- Global rules go in a layer of `src/styles/global.css` (BaseLayout imports it) or, for the post body, of `src/styles/prose.css` (PostBody imports it). Global classes keep the `fv-` prefix.
- `tokens.css` holds the design's values. Add a token rather than a raw design value anywhere else (Stylelint refuses a raw colour, font, size, shadow or radius).
- Everything one component owns, its states and breakpoints included, goes in its scoped `<style>`, with unprefixed class names. Scoped styles are unlayered, so they win over every global layer.

## Rules

- One owner per property: a component never sets a property that a global pattern or utility sets on the same element. On a `.fv-frame` element, set only vertical padding and margins (`padding-block`, never the `padding` shorthand).
- Never `define:vars`, `<style is:inline>` or `is:global` (and no `style=""`): the CSP blocks inline styles. Reach outside the component only with `:global(...)` in a selector, e.g. `:global([data-theme="dark"]) .glyph`.
- A component that accepts `class` passes it, with the rest of its props, to its root element: the rest carries Astro's scope attribute (see `IconButton.astro`).
- Mobile first, with only these breakpoints: `width < 375px`, `>= 600px`, `>= 821px`, `>= 1024px`. The only height queries are About's: `(width >= 600px) and (height < 480px)` (a phone on its side) and `(width >= 1024px) and (height >= 480px)` (docs/decisions.md, "A phone on its side gets the two columns"). A two-column layout is a screen layout: `@media screen and (...)`, so paper stays one column.
- Hover styles only inside `@media (hover: hover)`; `:active` styles apply everywhere.
- A component that is no use on paper hides itself in its own `@media print`, not in a global block: scoped styles are unlayered, so a global rule would lose to them and need `!important` (docs/decisions.md, "Print rules live in each component, not in one global block"). The light palette, the sheet margins and the zero gutters are `tokens.css` and `global.css`'s.
- Keep the 44px hit targets (`--hit`, `.fv-hit44`), the `--ring` focus ring and the reduced-motion handling. Re-check contrast (WCAG 2.2 AA, both themes) if a colour token moves.
- A focus ring is drawn outside its control, so an ancestor with `overflow` other than `visible` clips it: draw it inside the control or around the container (docs/decisions.md, "Focus rings"). `tests/golden/layouts/focus.spec.ts` fails on a clipped ring, on every page.
- Images go through `astro:assets`: the cover and the portrait as `<Picture formats={["avif", "webp"]}>`, with the widths and `sizes` from docs/spec.md §8; a post's figures are `:::figure` blocks, which Astro's Markdown image handling serves (docs/spec.md §8, Figures).
