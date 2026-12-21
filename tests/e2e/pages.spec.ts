import { expect, test } from "@playwright/test";
import { SEARCH_RESULT } from "@/lib/seo";
import { ROUTES } from "@/site";
import { sitePages } from "../shared/pages";

/*
 * What every page of the site owes a visitor and a crawler (docs/spec.md §7) beyond the title,
 * description and social head each page is held to exactly (head.spec.ts): it answers with the
 * right status and no redirect, has one h1, keeps browser translation off, carries the build
 * marker the deploy check waits for, tells feed readers where the feed is, draws no empty list and
 * has a title and a description that fit a search result (docs/decisions.md, "A title is at most
 * 42 characters and an excerpt at most 160"). The post pages are one template: the golden suite
 * checks them.
 */

for (const { path, status } of sitePages()) {
  test(`${path} answers ${status} with one h1, the head every page owes and no empty list`, async ({
    page,
  }) => {
    const response = await page.goto(path);
    expect(response?.status(), "HTTP status").toBe(status);
    expect
      .soft(response?.request().redirectedFrom()?.url(), "URL redirects")
      .toBeUndefined();
    await expect
      .soft(page.getByRole("heading", { level: 1 }), "h1")
      .toHaveCount(1);

    // Browser translation is off: the page is English and its wording is deliberate
    const html = page.locator("html");
    await expect.soft(html, "lang").toHaveAttribute("lang", "en");
    await expect.soft(html, "translate").toHaveAttribute("translate", "no");
    await expect
      .soft(page.locator('meta[name="google"]'), "notranslate")
      .toHaveAttribute("content", "notranslate");
    // production.yaml polls for the build marker after a deploy: it times out, naming "deploy not
    // live", when a page stops carrying it. A build outside Cloudflare writes "local"
    await expect
      .soft(page.locator('meta[name="build"]'), "build marker")
      .toHaveAttribute("content", /^(local|[0-9a-f]{40})$/);
    await expect
      .soft(
        page.locator('link[rel="alternate"][type="application/rss+xml"]'),
        "the feed's address",
      )
      .toHaveAttribute("href", ROUTES.feed);

    // A site with no published post still has these pages: its lists are then left out, not drawn
    // empty, and a screen reader would announce a list with nothing in it
    await expect
      .soft(
        page.locator("ul:not(:has(> li)), ol:not(:has(> li))"),
        "empty lists",
      )
      .toHaveCount(0);

    // A search result cuts a longer title with "…"
    await expect
      .soft(page, "title length")
      .toHaveTitle(new RegExp(`^[\\s\\S]{1,${SEARCH_RESULT.title}}$`));

    // The 404 has no description (head.spec.ts); the others fit a search result
    if (status !== 404) {
      await expect
        .soft(page.locator('meta[name="description"]'), "description length")
        .toHaveAttribute(
          "content",
          new RegExp(`^[\\s\\S]{0,${SEARCH_RESULT.description}}$`),
        );
    }
  });
}
