import { expect, test } from "@playwright/test";

/*
 * The skip link (docs/spec.md §6, §12): hidden until focused, the first Tab stop, fully visible
 * when focused, and following it puts keyboard focus on <main>. Every page gets it from the same
 * layout, so one page shows it; the engines differ in where Tab goes and what they scroll, so it
 * runs in all four browsers.
 */

test("the skip link is hidden, then the first Tab stop, and moves focus to main", async ({
  page,
}) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: "Skip to content" });

  // It sits above the window until focused
  await expect(skip).not.toBeInViewport();

  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });

  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});
