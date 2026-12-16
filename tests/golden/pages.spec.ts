import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { isPostPath, NOT_FOUND_PATH, sitemapLocs } from "../shared/pages";
import { GOLDEN_DIST } from "./expected";
import { PAGES } from "./pages";

/*
 * The screenshots and the page audits (axe, focus rings, faces, overflow) run on `PAGES`, a list
 * kept by hand, and nothing else audits a page (docs/decisions.md, "The page audits run on the
 * fixture site alone"), so this fails for a page the fixture build has and the list lacks. The
 * posts (listed by shape) and the 404 (in no sitemap) stay out of the comparison.
 */

/** The pages in the fixture build's sitemap */
const built = readdirSync(GOLDEN_DIST)
  .filter((file) => /^sitemap-\d+\.xml$/.test(file))
  .flatMap((file) => sitemapLocs(readFileSync(join(GOLDEN_DIST, file), "utf8")))
  .map((url) => new URL(url).pathname);

const isPage = (path: string) => !isPostPath(path) && path !== NOT_FOUND_PATH;

test("every page the site builds is in PAGES, so it is screenshotted and audited", () => {
  expect(
    built.filter(isPage).toSorted(),
    "+ a page the fixture build has and PAGES (tests/golden/pages.ts) lacks, - the reverse",
  ).toEqual(
    PAGES.map(({ path }) => path)
      .filter(isPage)
      .toSorted(),
  );
});
