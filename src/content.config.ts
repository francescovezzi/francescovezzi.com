import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { postFrontmatter } from "@/lib/content/frontmatter";
import { POSTS_DIR } from "@/site";

/**
 * Posts (docs/spec.md §4). The file name is the slug: the URL and the
 * feed's guid, so it never changes once published. The frontmatter is checked here, and the
 * rules that compare posts with each other and with their files in src/lib/content/rules.ts,
 * which getPosts() runs (a `related` slug must name a post): pages never read the collection
 * directly.
 */
const writing = defineCollection({
  loader: glob({
    pattern: "*.md",
    // The golden suite builds from frozen posts (tests/golden/site) by setting SITE_CONTENT_DIR
    base: process.env["SITE_CONTENT_DIR"] ?? POSTS_DIR,
    // The id is the file name as written, not Astro's tidied version of it, so a file name that
    // isn't a clean slug fails the build instead of quietly becoming another URL
    generateId: ({ entry }) => entry.replace(/\.md$/, ""),
  }),
  schema: ({ image }) => postFrontmatter(image),
});

export const collections = { writing };
