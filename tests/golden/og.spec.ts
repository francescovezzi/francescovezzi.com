import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { PAGE_CARD_KEYS } from "@/site";
import { GOLDEN_DIST, KITCHEN_SINK, PLAIN, POSTS } from "./expected";

/*
 * The link-preview cards of the fixture site (src/lib/og): one per page and per published post,
 * drawn by the build. The build draws them all, and the list below says it draws no other (so
 * the draft has none). A card is a template filled with text, so the pictures are compared
 * for each kind of card, not for each post: the three pages', and a post's with a title on one
 * line and on two. The comparison is pixel by pixel with the images in __screenshots__/og/, like
 * the pages are: a change to the template or to a card's text shows up as a diff to look at, and
 * `pnpm test:golden:update` accepts it.
 */

test("the build draws one card for each page and each published post, and no other", () => {
  expect(
    readdirSync(join(GOLDEN_DIST, "assets/og")).toSorted(),
    "files in dist-golden/assets/og",
  ).toEqual(
    [...PAGE_CARD_KEYS, ...POSTS.map(({ slug }) => slug)]
      .map((key) => `${key}.png`)
      .toSorted(),
  );
});

// A page's card is named after the page, a post's after its slug. The plain post's title fits one
// line, the kitchen-sink post's takes two
const DRAWN = [...PAGE_CARD_KEYS, PLAIN, KITCHEN_SINK];

for (const key of DRAWN) {
  test(`the card of ${key} is drawn as designed`, async ({ request }) => {
    const response = await request.get(`/assets/og/${key}.png`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
    expect(await response.body()).toMatchSnapshot(["og", `${key}.png`], {
      maxDiffPixels: 0,
      threshold: 0,
    });
  });
}
