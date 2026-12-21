import { statSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import { SITE } from "@/site";
import { DIST } from "../shared/pages";

/*
 * The footer is how a visitor reaches the author (docs/spec.md §5): the email, the profiles
 * elsewhere, the feed and the link to the source. The links to other sites open in a new tab, say
 * so to a screen reader, and the profiles name the author's own (`rel="me"`). Its look, with the
 * clouds and the TV, is the golden screenshots'.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the footer's profiles open in a new tab, and say so", async ({
  page,
}) => {
  const footer = page.getByRole("contentinfo");
  for (const { label, url } of SITE.profiles) {
    const link = footer.getByRole("link", { name: new RegExp(`^${label}`) });
    await expect.soft(link, label).toHaveAttribute("href", url);
    await expect.soft(link, label).toHaveAttribute("target", "_blank");
    // Opening a page of someone else's must not hand it the opener
    await expect.soft(link, label).toHaveAttribute("rel", /\bnoopener\b/);
    await expect.soft(link, label).toHaveAttribute("rel", /\bnoreferrer\b/);
    // These are the author's own profiles: a profile can check that they point back
    await expect.soft(link, label).toHaveAttribute("rel", /\bme\b/);
    await expect(
      link,
      `${label} says it opens in a new tab`,
    ).toHaveAccessibleName(/\(opens in new tab\)$/);
  }
});

// The clouds, the stars and the TV are decoration (docs/spec.md §5): a screen reader meets the
// line, the contact links (the email first), the © line, the feed link and the source link, and
// nothing it would have to describe
test("a screen reader meets the footer's words and links alone: its clouds, stars and TV are hidden", async ({
  page,
}) => {
  await expect(page.getByRole("contentinfo")).toMatchAriaSnapshot(`
    - contentinfo:
      - /children: equal
      - paragraph
      - navigation "Contact":
        - link "Email"
      - text: /© \\d{4} .+/
      - link "RSS feed"
      - link "Open source (opens in new tab)"
  `);
});

// "Open source :)" goes to `SITE.repo` (docs/spec.md §5). The smile is for the eye: a screen reader
// says "Open source", which the exact name checks.
test("the footer's Open source link goes to the repository, in a new tab", async ({
  page,
}) => {
  const link = page
    .getByRole("contentinfo")
    .getByRole("link", { name: /^Open source/ });
  await expect(link).toHaveAttribute("href", SITE.repo);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /\bnoopener\b/);
  await expect(link).toHaveAttribute("rel", /\bnoreferrer\b/);
  await expect(link).toHaveAccessibleName("Open source (opens in new tab)");
});

// The last line holds © · RSS feed · Open source beside the TV, which needs about 480px. Under
// 600px the © has the line to itself and the other two sit together under it, so nothing wraps
// around a dot; from 600px all three share one line. The screenshots show 320, 375 and 768px, not
// the edge between them.
test("on a phone the © has its own line, and from 600px the footer's last line is one", async ({
  page,
}) => {
  const footer = page.getByRole("contentinfo");
  const tops = async () => {
    const top = (locator: Locator) =>
      locator.evaluate((el) => el.getBoundingClientRect().top);
    return {
      copyright: await top(footer.getByText(/^© \d{4}/)),
      feed: await top(footer.getByRole("link", { name: "RSS feed" })),
      source: await top(footer.getByRole("link", { name: /^Open source/ })),
    };
  };

  await page.setViewportSize({ width: 599, height: 800 });
  const phone = await tops();
  expect(phone.copyright, "the © is above the links").toBeLessThan(phone.feed);
  expect(phone.source, "RSS feed and Open source share a line").toBeCloseTo(
    phone.feed,
    0,
  );

  await page.setViewportSize({ width: 600, height: 800 });
  const wide = await tops();
  expect(wide.feed, "the © and RSS feed share a line").toBeCloseTo(
    wide.copyright,
    0,
  );
  expect(wide.source, "and so does Open source").toBeCloseTo(wide.copyright, 0);
});

// The © year is the year the site was built (docs/spec.md §6; docs/decisions.md, "The golden build
// is pinned to one date"). Only the golden build pins it; the real build follows the clock, so it
// can't be stuck on a year (or on 1980, as a build that inherited SOURCE_DATE_EPOCH would print).
// The year is compared with the day dist/ was written, not today's, so a run after midnight on
// 1 January still passes.
test("the footer prints the year the site was built", async ({ page }) => {
  const built = statSync(join(DIST, "index.html")).mtime.getUTCFullYear();
  await expect(page.getByRole("contentinfo")).toContainText(
    `© ${built} ${SITE.name}`,
  );
});
