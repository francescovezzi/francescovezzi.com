import { expectPostHead } from "../shared/head";
import { KITCHEN_SINK_PATH } from "./expected";
import { test } from "./harness";

/*
 * The head of a post (docs/spec.md §7): the title, the lead and the date the page shows, repeated
 * in the head, the card address and the structured data, and the card really served. The head is
 * built from the same values for every post, so one post stands for all: the kitchen-sink post,
 * which always exists. The tags are tags.spec.ts's, the pictures of the cards og.spec.ts's.
 */

test("the head of a post describes the post", async ({ page, request }) => {
  await page.goto(KITCHEN_SINK_PATH);
  await expectPostHead(page, request, KITCHEN_SINK_PATH);
});
