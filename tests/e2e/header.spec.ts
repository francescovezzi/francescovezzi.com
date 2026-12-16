import { expect, test } from "@playwright/test";
import { expectCurrentDrawn } from "../shared/header";
import { sitePages } from "../shared/pages";

/*
 * The header marks where the visitor is (docs/spec.md §5, §6): the page itself with
 * aria-current="page", and an underline under the link that is marked and under no other. A post
 * marks Writing with "true", which isn't the Writing page itself: that is the golden post-table
 * spec's, on a fixture post. The 404 has no header: it is a scene of its own (not-found.spec.ts).
 * It follows the site's pages, so a new page has to be added here on purpose.
 */

const LINKS = ["Francesco Vezzi", "Writing", "About"];

function marked(path: string): { name: string; value: "page" } {
  if (path === "/") return { name: "Francesco Vezzi", value: "page" };
  if (path === "/writing/") return { name: "Writing", value: "page" };
  if (path === "/about/") return { name: "About", value: "page" };
  throw new Error(`header.spec doesn't know what ${path} should mark: add it`);
}

for (const { path } of sitePages().filter(({ status }) => status !== 404)) {
  test(`the header on ${path} marks the current page`, async ({ page }) => {
    await page.goto(path);
    const expected = marked(path);
    const header = page.getByRole("banner");
    for (const name of LINKS) {
      const link = header.getByRole("link", { name, exact: true });
      // Present first: a link that isn't there would pass the `not` below
      await expect(link).toBeVisible();
      if (expected.name === name) {
        await expect(link).toHaveAttribute("aria-current", expected.value);
      } else {
        await expect(link).not.toHaveAttribute("aria-current");
      }
    }
    await expectCurrentDrawn(page);
  });
}

// A page answers a pointer as a title does (docs/spec.md §5, §6.5): it keeps its colour and gets a
// 2px underline in the wordmark's clay, so the wordmark stays the header's only clay text. Hover is
// a desktop pointer's: the root specs run in Chromium with one. The clay is read off the wordmark,
// which is drawn in it.
test("a page under a pointer is underlined in clay and keeps its colour", async ({
  page,
}) => {
  await page.goto("/");
  const header = page.getByRole("banner");
  const clay = await header
    .getByRole("link", { name: "Francesco Vezzi", exact: true })
    .evaluate((link) => getComputedStyle(link).color);

  for (const name of ["Writing", "About"]) {
    const link = header.getByRole("link", { name, exact: true });
    const colour = await link.evaluate((el) => getComputedStyle(el).color);
    expect(colour, `${name} at rest isn't the clay`).not.toBe(clay);
    await expect(link).toHaveCSS("text-decoration-line", "none");

    await link.hover();
    await expect(link).toHaveCSS("text-decoration-line", /underline/);
    await expect(link).toHaveCSS("text-decoration-color", clay);
    await expect(link).toHaveCSS("text-decoration-thickness", "2px");
    await expect(link).toHaveCSS("color", colour);
  }
});

// The appearance button's own turn is its feedback under a pointer, so the chip behind it shows
// only while it is pressed (docs/spec.md §6). Hover is a desktop pointer's: the root specs run in
// Chromium with one.
test("the appearance button shows its chip only while it is pressed, not under a pointer", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.getByRole("button", {
    name: /^Switch to .* appearance$/,
  });
  const transparent = "rgba(0, 0, 0, 0)";
  await expect(button).toHaveCSS("background-color", transparent);

  await button.hover();
  await expect(button).toHaveCSS("background-color", transparent);

  await page.mouse.down();
  await expect(button).not.toHaveCSS("background-color", transparent);
});
