import type { Features } from "satteri";

/**
 * How a post's Markdown is parsed (docs/spec.md §4): GitHub-flavoured Markdown (Astro's default),
 * `:::` directives for notes and pull quotes, and smart punctuation. Shared by the site and the
 * feed, so both read the same document.
 */
export const features = {
  gfm: true,
  directive: true,
  smartPunctuation: true,
} as const satisfies Features;
