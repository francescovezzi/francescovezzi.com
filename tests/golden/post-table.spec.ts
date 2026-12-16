import { expectCurrentDrawn } from "../shared/header";
import { KITCHEN_SINK_PATH, pathOfPost, POSTS } from "./expected";
import { expect, test } from "./harness";

/*
 * docs/spec.md §4's table on the rendered post pages: each post's title and dates, whether it has
 * a cover and a TOC, and where Keep reading leads. The values come from
 * tests/golden/expected.ts, so they are pinned to the frozen posts and never to live content. A
 * post's date is checked on the page by the head check (tests/shared/head.ts) and in the lists
 * (lists.spec.ts).
 */

test.describe("each post page shows what docs/spec.md §4's table says", () => {
  for (const post of POSTS) {
    test(`${post.slug}: title, dates, cover, TOC and Keep reading`, async ({
      page,
      visit,
    }) => {
      await visit(pathOfPost(post.slug));

      await expect
        .soft(page.getByRole("heading", { level: 1 }))
        .toHaveText(post.title);

      // One date is bare; a post that was updated labels both, and the post page is the only
      // place that shows the update: a second date elsewhere would compete with it
      const header = page.getByRole("article").locator("header");
      if (post.updated !== undefined) {
        await expect
          .soft(header.getByText(`Published ${post.dateLabel}`))
          .toBeVisible();
        await expect
          .soft(header.getByText(`Updated ${post.updatedLabel}`))
          .toBeVisible();
        expect
          .soft(
            await header
              .locator("time")
              .evaluateAll((times) =>
                times.map((time) => time.getAttribute("datetime")),
              ),
          )
          .toEqual([post.date, post.updated]);
      } else {
        await expect.soft(header.locator("time")).toHaveText(post.dateLabel);
        await expect.soft(header.getByText(/Published|Updated/)).toHaveCount(0);
      }
      await expect
        .soft(
          page.getByRole("region", { name: "Keep reading" }).locator("time"),
          "Keep reading shows no dates",
        )
        .toHaveCount(0);

      const figure = page.getByRole("figure");
      if (post.caption !== undefined) {
        await expect.soft(figure.getByText(post.caption)).toBeVisible();
      } else {
        await expect.soft(figure).toHaveCount(0);
      }

      // "On this page" shows in one form at any width: a column or a disclosure
      const toc = page.getByRole("navigation", { name: "On this page" });
      if (post.toc.length > 0) {
        await expect.soft(toc).toBeVisible();
        await expect(toc.getByRole("link")).toHaveText([...post.toc]);
      } else {
        await expect.soft(toc).toHaveCount(0);
      }

      const hrefs = await page
        .getByRole("region", { name: "Keep reading" })
        .getByRole("heading", { level: 3 })
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      expect
        .soft(hrefs, "Keep reading")
        .toEqual(post.keepReading.map(pathOfPost));
    });
  }
});

// The same for every post, so one stands for all. tests/e2e/header.spec.ts checks it on the
// built site's posts, of which there may be none.
test("the header marks Writing as the section a post belongs to, and underlines it as it does a page", async ({
  page,
  visit,
}) => {
  await visit(KITCHEN_SINK_PATH);
  await expect(
    page
      .getByRole("banner")
      .getByRole("link", { name: "Writing", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await expectCurrentDrawn(page);
});
