import { Resolver } from "node:dns/promises";
import { expect, test } from "@playwright/test";
import { MS_PER_DAY } from "@/lib/day";
import { FEED_CONTENT_TYPE } from "../shared/feed";
import { NOT_FOUND_PATH } from "../shared/pages";
import { SITE } from "./site";

// Ask public resolvers, not the machine's cache, to see what the internet sees
const resolver = new Resolver();
resolver.setServers(["1.1.1.1", "8.8.8.8"]);

test.describe("web", () => {
  test("home is served and indexable", async ({ request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    expect(
      res.headers()["x-robots-tag"],
      "production must not send noindex",
    ).toBeUndefined();
  });

  test("unknown paths return the custom 404 page", async ({ request }) => {
    const res = await request.get(NOT_FOUND_PATH);
    expect(res.status()).toBe(404);
    expect(await res.text(), "our page, not a generic error").toContain(
      "Francesco Vezzi",
    );
  });

  test("robots.txt allows crawlers and points to the sitemap", async ({
    request,
  }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain("Allow: /");
    expect(text).toContain(`Sitemap: ${SITE.origin}/sitemap-index.xml`);
  });

  test("the feed is served as RSS with the posts in full", async ({
    request,
  }) => {
    const res = await request.get("/rss.xml");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(FEED_CONTENT_TYPE);
    const xml = await res.text();
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain("<content:encoded>");
  });

  test("TLS is modern and the certificate is not about to expire", async ({
    request,
  }) => {
    const res = await request.get("/");
    const tls = await res.securityDetails();
    // API requests report Node's naming: "TLSv1.3", not the browser's "TLS 1.3"
    expect(tls?.protocol).toMatch(/^TLSv1\.[23]$/);

    // validTo is in seconds; Cloudflare renews well before expiry
    const daysLeft = ((tls?.validTo ?? 0) * 1000 - Date.now()) / MS_PER_DAY;
    expect(daysLeft, "days until certificate expiry").toBeGreaterThan(14);
    // Certificates can't last over ~400 days, so a larger number means a unit mistake
    expect(daysLeft, "certificate lifetime sanity check").toBeLessThan(400);
  });
});

test.describe("redirects", () => {
  const cases = [
    { from: `http://${SITE.host}/`, to: `${SITE.origin}/` },
    { from: `https://www.${SITE.host}/a?b=1`, to: `${SITE.origin}/a?b=1` },
  ];

  for (const { from, to } of cases) {
    test(`${from} → 301 → ${to}`, async ({ request }) => {
      // maxRedirects: 0 inspects the redirect itself instead of following it
      const res = await request.get(from, { maxRedirects: 0 });
      expect(res.status()).toBe(301);
      expect(res.headers().location).toBe(to);
    });
  }

  test("http://www ends on the canonical URL", async ({ request }) => {
    const res = await request.get(`http://www.${SITE.host}/`);
    expect(res.status()).toBe(200);
    expect(res.url()).toBe(`${SITE.origin}/`);
  });
});

test.describe("dns", () => {
  test("DMARC: exactly one record, policy reject", async () => {
    const records = (await resolver.resolveTxt(`_dmarc.${SITE.hostname}`)).map(
      (chunks) => chunks.join(""),
    );
    expect(records, "duplicate DMARC records disable DMARC").toHaveLength(1);
    const [record = ""] = records;

    const tags = Object.fromEntries(
      record
        .split(";")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .map((tag) => tag.split("=").map((part) => part.trim())),
    );
    expect(tags.v).toBe("DMARC1");
    expect(tags.p).toBe("reject");
  });
});
