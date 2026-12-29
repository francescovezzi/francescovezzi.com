import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { DIST, distFiles } from "../shared/pages";

/*
 * The live site serves a picture only if a page uses it. The golden build reads its figures from
 * tests/golden/site, the live build from src/assets/posts, and one glob finds a figure's file in
 * either (src/lib/figure-images.ts): the live build imports the fixtures' images too, and no live
 * page uses one. What keeps them out of dist/ is the build dropping the pictures no page uses
 * (src/lib/unused-pictures.ts), which is also what keeps out a draft's figure or cover and a file
 * a deleted post left behind. The fixtures' pictures stand in for all of those. Files are
 * compared by their bytes, not their names, because a post's own figure may well be called what a
 * fixture's is.
 */

const FIXTURE_FIGURES = join(
  import.meta.dirname,
  "../golden/site/assets/posts",
);

const digest = (file: string) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

test("the built site holds no picture of the fixture site", () => {
  const fixtures = new Set(
    readdirSync(FIXTURE_FIGURES, { encoding: "utf8", recursive: true })
      .filter((file) => /\.(png|jpe?g|webp|avif)$/.test(file))
      .map((file) => digest(join(FIXTURE_FIGURES, file))),
  );
  expect(
    fixtures.size,
    "the fixture site has figures to look for",
  ).toBeGreaterThan(0);

  const leaked = distFiles().filter(
    (file) =>
      /\.(png|jpe?g|webp|avif)$/.test(file) &&
      fixtures.has(digest(join(DIST, file))),
  );
  expect(leaked, "pictures of the fixture site in dist/").toEqual([]);
});
