import { expect, test } from "@playwright/test";
import { expectAssetsServed, expectSecurityHeaders } from "../shared/headers";
import { NOT_FOUND_PATH, sitemapLocs } from "../shared/pages";

// Same specification as tests/build/headers.spec.ts, checked against what Cloudflare's edge actually serves.

test("every sitemap page serves the security headers", async ({ request }) => {
  const index = await request.get("/sitemap-index.xml");
  expect(index.status()).toBe(200);

  const pages: string[] = [];
  for (const sitemap of sitemapLocs(await index.text())) {
    pages.push(...sitemapLocs(await (await request.get(sitemap)).text()));
  }
  expect(pages).not.toHaveLength(0);

  for (const url of pages) {
    await test.step(url, async () => {
      const res = await request.get(url);
      expect(res.status()).toBe(200);
      expectSecurityHeaders(res);
      expect(res.headers()["cache-control"]).not.toContain("immutable");
      // The preview-URL noindex rule must never match the real domain.
      expect(res.headers()["x-robots-tag"]).toBeUndefined();
    });
  }
});

test("404 page serves the security headers", async ({ request }) => {
  const res = await request.get(NOT_FOUND_PATH);
  expect(res.status()).toBe(404);
  expectSecurityHeaders(res);
});

// The assets include a JPEG, which the feed's covers are too: the edge must send those the
// embeddable headers. The live feed may have no cover (a post needs none), so the check takes its
// JPEG from About's portrait, which the site always has (tests/shared/headers.ts, siteAssets)
test("fingerprinted assets are immutable, and a JPEG can be embedded by other origins", async ({
  request,
}) => {
  await expectAssetsServed(request);
});

test("edge serves the HTML we built, with nothing injected", async ({
  request,
}) => {
  // e2e proves the built HTML satisfies the CSP. Cloudflare features such as Email
  // Obfuscation, Rocket Loader or Web Analytics auto-injection rewrite HTML at the edge.
  const html = await (await request.get("/")).text();
  expect(html).not.toContain("/cdn-cgi/");
  expect(html).not.toContain("cloudflareinsights");
});

test("the _headers and _redirects files themselves are not served", async ({
  request,
}) => {
  expect((await request.get("/_headers")).status()).toBe(404);
  expect((await request.get("/_redirects")).status()).toBe(404);
});
