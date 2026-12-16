import { expect, test } from "./harness";

/*
 * Under a pointer a post's title is underlined and keeps its colour (docs/spec.md §6.5): a title is
 * content, so it answers as a link in a post does, where the footer's links change colour. Writing stands for every list: its title link is stretched over the row, so the
 * underline follows a pointer anywhere on it. Hover is a desktop pointer's, so this runs in
 * Chromium.
 */

test("a title in a Writing row underlines under a pointer anywhere on the row, and keeps its colour", async ({
  page,
  visit,
}) => {
  await visit("/writing/");
  const row = page.getByRole("main").getByRole("listitem").first();
  const title = row.getByRole("heading").getByRole("link");
  const transparent = "rgba(0, 0, 0, 0)";
  await expect(title).toHaveCSS("text-decoration-color", transparent);
  const colour = await title.evaluate((el) => getComputedStyle(el).color);

  // On the excerpt, not the title: locator.hover() refuses it, since the link covers it
  const excerpt = await row.getByRole("paragraph").boundingBox();
  if (!excerpt) throw new Error("the excerpt has no box");
  await page.mouse.move(
    excerpt.x + excerpt.width / 2,
    excerpt.y + excerpt.height / 2,
  );

  await expect(title).not.toHaveCSS("text-decoration-color", transparent);
  await expect(title).toHaveCSS("color", colour);
});
