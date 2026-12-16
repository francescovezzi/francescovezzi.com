import { expect, type Page } from "@playwright/test";

/** Waits two frames, so the last layout and paint have settled. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}

/**
 * Waits until a page has fully rendered: its landmarks are up (a header and a footer, unless it is
 * a scene), the fonts are loaded and the
 * images are decoded, so a screenshot or a measurement sees the final page.
 */
export async function waitForRender(page: Page): Promise<void> {
  // A scene (the 404) is a page of its own, with no header and no footer
  const scene = (await page.locator("html[data-scene]").count()) > 0;
  if (!scene) await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  if (!scene) await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Lazy images below the fold would be blank in a full-page screenshot
    await Promise.all(
      Array.from(document.images, async (image) => {
        image.loading = "eager";
        try {
          await image.decode();
        } catch {
          // A broken image has nothing left to load
        }
      }),
    );
  });
  await settle(page);
}
