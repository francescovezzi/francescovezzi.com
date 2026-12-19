import { KITCHEN_SINK_PATH } from "./expected";
import { expect, test } from "./harness";

/*
 * A link in a post (docs/spec.md §4) that goes to another site opens in a new tab and says so, as
 * the footer's and About's do. The kitchen-sink post links to the site's own page and to one of
 * its sections, to another site and to an email address.
 */

test("a post's link to another site opens in a new tab and says so; its other links don't", async ({
  page,
  visit,
}) => {
  await visit(KITCHEN_SINK_PATH);
  const body = page.getByRole("article");

  const other = body.getByRole("link", { name: /^another site/ });
  await expect(other).toHaveAttribute("target", "_blank");
  // Opening a page of someone else's must not hand it the opener
  await expect(other).toHaveAttribute("rel", "noopener noreferrer");
  await expect(other).toHaveAccessibleName("another site (opens in new tab)");

  // Links that stay on the site, or open the mail app, replace nothing
  for (const name of [
    "the About page",
    "a section further down",
    "an email address",
  ]) {
    const link = body.getByRole("link", { name, exact: true });
    await expect.soft(link, name).not.toHaveAttribute("target");
    await expect.soft(link, name).not.toHaveAttribute("rel");
  }
});
