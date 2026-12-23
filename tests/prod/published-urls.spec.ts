import { expect, test, type APIRequestContext } from "@playwright/test";
import { pagePaths, sitemapLocs } from "../shared/pages";
import { readRedirects } from "../shared/redirects";

/*
 * A published address never stops working. The live sitemap lists what visitors, search engines
 * and other sites can reach today; every one of those paths must be a page of the build in
 * dist/ or have a rule in public/_redirects. Deleting or renaming a post needs a redirect.
 *
 * It runs before a deploy, while the live site is still the old version: the pre-push hook runs it
 * after `pnpm verify`, and CI on pull requests and main after the build (`pnpm test:published`).
 * Never after one: the live site is then the build itself, so the check would always pass, and the
 * Production workflow builds nothing (project `published` in playwright.prod.config.ts keeps it out of
 * `pnpm test:prod`). It needs the network, so it isn't part of `pnpm verify`. The live site has a
 * sitemap, so one that can't be read is a failure, not a reason to skip: a guard that passes while
 * the site is down or has lost its sitemap protects nothing.
 */

/** The paths the live site lists in its sitemap */
async function livePaths(request: APIRequestContext): Promise<string[]> {
  const index = await request.get("/sitemap-index.xml");
  expect(index.status(), "the live sitemap-index.xml status").toBe(200);
  const indexText = await index.text();
  expect(indexText, "the live sitemap index").toContain("<sitemapindex");

  const paths: string[] = [];
  for (const sitemap of sitemapLocs(indexText)) {
    const response = await request.get(new URL(sitemap).pathname);
    expect(response.status(), `${sitemap} status`).toBe(200);
    paths.push(
      ...sitemapLocs(await response.text()).map((url) => new URL(url).pathname),
    );
  }
  expect(paths, "pages the live sitemap lists").not.toHaveLength(0);
  return paths;
}

test("every address the live site lists is still a page or a redirect", async ({
  request,
}) => {
  const live = await livePaths(request);

  const rules = readRedirects();
  const served = new Set([...pagePaths(), ...rules.map((rule) => rule.from)]);

  const lost = live.filter((path) => !served.has(path));
  expect(
    lost,
    "published addresses with no page and no redirect: add a rule to public/_redirects, with and without the trailing slash",
  ).toEqual([]);
});
