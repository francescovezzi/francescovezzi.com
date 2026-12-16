import { KITCHEN_SINK_PATH } from "../expected";
import { expect, test } from "../harness";

/*
 * A "Keep reading" row is one link (docs/spec.md §5): the title's link is stretched over the title
 * and its excerpt, so a thumb that lands on the excerpt still follows it. How a stretched link is
 * hit is a matter of the engine, so it runs in all four browsers. Where each row leads is
 * post-table.spec.ts's.
 */

test("a Keep reading row can be followed from its excerpt", async ({
  page,
  visit,
}) => {
  await visit(KITCHEN_SINK_PATH);
  const row = page
    .getByRole("region", { name: "Keep reading" })
    .getByRole("listitem")
    .first();
  const href = await row.getByRole("link").getAttribute("href");
  expect(href).toBeTruthy();

  // A click is at window coordinates, so the row has to be in the window first
  await row.scrollIntoViewIfNeeded();
  const excerpt = await row.getByRole("paragraph").boundingBox();
  if (!excerpt) throw new Error("the excerpt has no box");
  // Not locator.click(): it refuses an element another one covers, and the link covers the excerpt
  await page.mouse.click(
    excerpt.x + excerpt.width / 2,
    excerpt.y + excerpt.height / 2,
  );
  await expect(page).toHaveURL((url) => url.pathname === href);
});
