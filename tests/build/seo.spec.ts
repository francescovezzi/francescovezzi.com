import { expect, test, type APIRequestContext } from "@playwright/test";
import { SITE } from "@/site";
import {
  distFiles,
  isPostPath,
  sitemapEntries,
  sitemapLocs,
} from "../shared/pages";

/*
 * What crawlers read before they read a page (docs/spec.md §7): robots.txt and the sitemap. What
 * each page's <head> says is tests/e2e/head.spec.ts's.
 */

const ORIGIN = SITE.url;

/**
 * Every page the build wrote, as the path it is served at (dist/about/index.html is /about/).
 * It is the sitemap's reference because it doesn't read the sitemap: the 404 page is
 * dist/404.html, not an index.html, so it is out by construction.
 */
function builtPagePaths(): string[] {
  return distFiles()
    .filter((file) => file === "index.html" || file.endsWith("/index.html"))
    .map((file) => `/${file.slice(0, -"index.html".length)}`);
}

/** The sitemaps the index names, and the pages they list, as served */
async function servedSitemap(request: APIRequestContext) {
  const index = await request.get("/sitemap-index.xml");
  expect(index.status(), "sitemap-index.xml status").toBe(200);

  const sitemaps = sitemapLocs(await index.text());
  expect(sitemaps.length, "sitemaps in the index").toBeGreaterThan(0);
  for (const sitemap of sitemaps) {
    expect(sitemap.startsWith(`${ORIGIN}/`), sitemap).toBe(true);
  }
  const pages: string[] = [];
  const dates = new Map<string, string | null>();
  for (const sitemap of sitemaps) {
    const res = await request.get(new URL(sitemap).pathname);
    expect(res.status(), `${sitemap} status`).toBe(200);
    expect(res.headers()["content-type"], `${sitemap} type`).toMatch(/xml/);
    const xml = await res.text();
    const entries = sitemapEntries(xml);
    pages.push(...entries.keys());
    for (const [loc, lastmod] of entries) dates.set(loc, lastmod);
  }
  return { sitemaps, pages, dates };
}

test("robots.txt lets every crawler in and names the sitemap", async ({
  request,
}) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toMatch(/^text\/plain/);

  const lines = (await res.text())
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  expect(lines).toEqual([
    "User-agent: *",
    "Allow: /",
    `Sitemap: ${ORIGIN}/sitemap-index.xml`,
  ]);
});

test("the sitemap lists every page of the site except the 404", async ({
  request,
}) => {
  const { pages } = await servedSitemap(request);

  for (const page of pages) {
    expect
      .soft(page.startsWith(`${ORIGIN}/`), `${page} on this site`)
      .toBe(true);
    expect.soft(page.endsWith("/"), `${page} ends in a slash`).toBe(true);
  }
  const paths = pages.map((page) => new URL(page).pathname);
  expect(paths.some((path) => /^\/404(\/|\.html)?$/.test(path))).toBe(false);
  expect(paths.toSorted()).toEqual(builtPagePaths().toSorted());
});

// Crawlers fetch a dated page again when its date moves, and stop trusting dates that are wrong:
// so a post says when it last changed, and no other page, which has no date to keep true, says
// anything
test("a post's sitemap entry is dated, and no other page's is", async ({
  request,
}) => {
  const { dates } = await servedSitemap(request);
  for (const [loc, lastmod] of dates) {
    if (isPostPath(new URL(loc).pathname)) {
      expect.soft(lastmod, `${loc} lastmod`).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    } else {
      expect.soft(lastmod, `${loc} has no lastmod`).toBeNull();
    }
  }
});
