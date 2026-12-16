import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The frozen site the golden suite builds from: the posts, their covers and the expected feed */
const FIXTURES = join(import.meta.dirname, "../golden/site");

const FIXTURE_POSTS = join(FIXTURES, "content/writing");

/** The feed the fixture posts must produce */
export const FEED_GOLDEN = join(FIXTURES, "rss.golden.xml");

/**
 * A fixture post's Markdown. Tests that pin docs/spec.md §4's table read it, so they keep holding
 * when a live post is edited, renamed or deleted.
 */
export function fixturePost(slug: string): string {
  return readFileSync(join(FIXTURE_POSTS, `${slug}.md`), "utf8");
}
