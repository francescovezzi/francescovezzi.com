import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { SITE, TAGS_FILE } from "@/site";
import { readFeed } from "../shared/feed";
import { KITCHEN_SINK, pathOfPost, POSTS } from "./expected";

/*
 * A post names its tags by slug; what leaves the page names them by label (docs/spec.md §7): an
 * article:tag in the head for social cards, keywords in the BlogPosting data, a category in the
 * feed. The labels come from the live list, src/content/tags.json, the one list the fixture posts
 * share with the real ones, so relabelling a tag changes nothing here. Tags are never shown on
 * the page.
 */

const LIST = JSON.parse(
  readFileSync(join(import.meta.dirname, "../..", TAGS_FILE), "utf8"),
) as Record<string, string>;

/** The labels of tags, in order; a slug the list lacks fails the test, as it fails the build */
const labelsOf = (tags: readonly string[]) =>
  tags.map((tag) => {
    const label = LIST[tag];
    if (label === undefined) throw new Error(`${tag} is not in tags.json`);
    return label;
  });

// The kitchen-sink post has two tags, in neither the list's order nor alphabetical, so the order
// shows; the head is built the same way for every post
const sink = POSTS.find(({ slug }) => slug === KITCHEN_SINK);
if (!sink) throw new Error("tests/golden/expected.ts has no kitchen-sink post");

test("a post names its tags by label in the head, in order", async ({
  page,
}) => {
  await page.goto(pathOfPost(sink.slug));
  const social = await page
    .locator('meta[property="article:tag"]')
    .evaluateAll((metas) => metas.map((meta) => meta.getAttribute("content")));
  expect(social, "article:tag").toEqual(labelsOf(sink.tags));

  const data: unknown = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ??
      "null",
  );
  expect(data).toMatchObject({ keywords: labelsOf(sink.tags) });
});

test("the feed gives each post its tags' labels as categories, in order", async ({
  page,
  request,
}) => {
  const response = await request.get("/rss.xml");
  const feed = await page.evaluate(readFeed, await response.text());
  const categories = new Map(
    feed.items.map((item) => [item.guid, item.categories]),
  );
  expect(categories.size, "items in the feed").toBe(POSTS.length);
  for (const post of POSTS) {
    expect
      .soft(categories.get(`${SITE.url}${pathOfPost(post.slug)}`), post.slug)
      .toBe(labelsOf(post.tags).join(", "));
  }
});
