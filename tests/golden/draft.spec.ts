import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { DRAFT, GOLDEN_DIST as DIST } from "./expected";

/*
 * A post marked draft: true is in the fixture posts, newer than the rest. The built site must
 * not show it anywhere: its page and its link-preview card, Home, Writing, Keep reading, the feed
 * and the sitemap are all files in dist-golden/, so one scan of their names and their text
 * covers every place it could leak. It is for `pnpm dev` only.
 */

/** Every file under dist-golden/, relative to it */
const built = readdirSync(DIST, { recursive: true, encoding: "utf8" });

test("the built site has no page, card or mention of the draft", () => {
  expect(
    built.filter((file) => file.includes(DRAFT.slug)),
    "files named after the draft",
  ).toEqual([]);

  const mentions = built.filter((file) => {
    if (!/\.(html|xml|txt|css|js|json|webmanifest)$/.test(file)) return false;
    const text = readFileSync(join(DIST, file), "utf8");
    return (
      text.includes(DRAFT.marker) ||
      text.includes(DRAFT.slug) ||
      text.includes(DRAFT.title)
    );
  });
  expect(mentions, "files that name the draft").toEqual([]);
});
