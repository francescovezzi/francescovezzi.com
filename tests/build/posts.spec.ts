import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { parseFrontmatter } from "astro/markdown";
import { POSTS_DIR } from "@/site";
import { postPaths, postSlug } from "../shared/pages";

/*
 * The posts the build publishes. Several tests loop over the post pages in the sitemap, and
 * with none they have nothing to check (a site with no published post is valid). This is what
 * stops that from hiding a post the build lost: the published posts in src/content/writing are
 * exactly the post pages in dist/. Nothing here names a post.
 */

const POSTS = join(import.meta.dirname, "../..", POSTS_DIR);

/** The slugs of the posts that aren't drafts: a draft is in `pnpm dev` only */
function publishedSlugs(): string[] {
  return (
    readdirSync(POSTS)
      .filter((file) => file.endsWith(".md"))
      // Read the way the build reads it: `draft: True` and `draft: true # hold` are drafts too
      .filter(
        (file) =>
          parseFrontmatter(readFileSync(join(POSTS, file), "utf8")).frontmatter[
            "draft"
          ] !== true,
      )
      .map((file) => file.replace(/\.md$/, ""))
  );
}

test("the built site has a page for each post that isn't a draft, and no other", () => {
  expect(
    postPaths().map(postSlug).toSorted(),
    "post pages in dist/ (run `pnpm build` if a post was added, renamed or published since)",
  ).toEqual(publishedSlugs().toSorted());
});
