import type { Locator } from "@playwright/test";
import { pathOfPost, POSTS } from "./expected";
import { expect, test } from "./harness";

/*
 * The lists of posts (docs/spec.md §5) on the fixture site: Writing lists every published post,
 * newest first, each with its date, and Home shows the newest, with no date: Home greets,
 * Writing is the archive. The draft among the fixtures is in none of them (draft.spec.ts). The
 * order is `POSTS`' (newest first), so a list in the wrong order, with a post missing or with one
 * too many, fails. Home stops at three, which the two fixture posts don't reach: that cap is not
 * checked (docs/decisions.md, "Two published fixtures").
 */

/** The rows of a list: where each links to, and the date it shows, if it shows one */
async function rowsOf(list: Locator) {
  const rows = await list.getByRole("listitem").all();
  return Promise.all(
    rows.map(async (row) => {
      const time = row.locator("time");
      return {
        href: (await row.getByRole("link").first().getAttribute("href")) ?? "",
        date:
          (await time.count()) > 0 ? await time.getAttribute("datetime") : null,
      };
    }),
  );
}

const expectedRows = (posts: typeof POSTS, dated: boolean) =>
  posts.map((post) => ({
    href: pathOfPost(post.slug),
    date: dated ? post.date : null,
  }));

test("Writing lists every post once, newest first, each with its title and date", async ({
  page,
  visit,
}) => {
  await visit("/writing/");
  const list = page.getByRole("main").getByRole("list");
  expect(await rowsOf(list)).toEqual(expectedRows(POSTS, true));

  const rows = await list.getByRole("listitem").all();
  for (const [index, row] of rows.entries()) {
    const post = POSTS[index];
    await expect
      .soft(row.getByRole("heading", { level: 2 }).getByRole("link"))
      .toHaveText(post?.title ?? "");
    await expect.soft(row.locator("time")).toHaveText(post?.dateLabel ?? "");
  }
});

test("Home lists the newest posts, with no date, and leads to Writing", async ({
  page,
  visit,
}) => {
  await visit("/");
  const posts = page.getByRole("region", { name: "Writing" });
  expect(await rowsOf(posts)).toEqual(expectedRows(POSTS, false));
  await expect(posts.getByRole("heading", { level: 3 })).toHaveCount(
    POSTS.length,
  );

  // A row has one link for a keyboard and a screen reader, its title: "Read more" repeats it for a
  // pointer and a finger, and is hidden from both
  for (const row of await posts.getByRole("listitem").all()) {
    await expect.soft(row.getByRole("link")).toHaveCount(1);
    await expect.soft(row.getByRole("paragraph")).toBeVisible();
  }

  await posts.getByRole("link", { name: "All writing" }).click();
  await expect(page).toHaveURL(/\/writing\/$/);
});
