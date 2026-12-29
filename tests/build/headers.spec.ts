import { expect, test } from "@playwright/test";
import { ROUTES } from "@/site";
import { FEED_CONTENT_TYPE } from "../shared/feed";
import { expectAssetsServed, expectSecurityHeaders } from "../shared/headers";
import { builtPages } from "../shared/pages";

/*
 * What the server sends (public/_headers, served by wrangler as Cloudflare serves it): every
 * header once with the value the file sets, none comma-joined from two rules. These are plain
 * HTTP requests, so no browser is involved and each runs once. That the file's values are safe is
 * tests/content/headers.spec.ts; that pages run under them is tests/e2e/csp.spec.ts.
 */

for (const { path, status } of builtPages()) {
  test(`${path} (${status}) serves the security headers, and its HTML is revalidated`, async ({
    request,
  }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(status);
    expectSecurityHeaders(res);
    expect(res.headers()["cache-control"]).not.toContain("immutable");
  });
}

// What the feed says is tests/golden/feed.spec.ts's: the live site may have no post
test("the feed is served as a feed, with the security headers", async ({
  request,
}) => {
  const res = await request.get(ROUTES.feed);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toMatch(FEED_CONTENT_TYPE);
  expectSecurityHeaders(res);
});

// Includes a JPEG, the one kind another origin may embed (the feed's covers and figures): see siteAssets
test("fingerprinted assets are immutable and carry the security headers", async ({
  request,
}) => {
  await expectAssetsServed(request);
});
