import type { Page } from "@playwright/test";
import { settle } from "../shared/render";
import { expect, test } from "./harness";
import { PAGES } from "./pages";

/*
 * Visual regression (docs/spec.md §12): one page per layout of the fixture site, at five widths
 * in the light appearance and at one of them in the dark one, compared pixel by pixel with the
 * screenshots in __screenshots__/. A change to the look shows up as a diff;
 * `pnpm test:golden:update` accepts it.
 *
 * Each page and width stands for a layout, not for a post: another post of the same shape would
 * only add images to review. The dark appearance changes colours and no layout, so a phone width
 * shows it; axe checks its contrast on every page (layouts/accessibility.spec.ts).
 */

// One width in each range the layout's breakpoints (375, 600, 821 and 1024px) cut out: 320 is
// below 375 and the narrowest a page must fit (WCAG reflow), 375 the base layout most phones use,
// 768 the tablet between 600 and 821, 840 the range where the header, the cover and About have
// switched and the post column's second track and About's have not, 1280 the desktop at the full frame. Up to
// 768px the window is a phone or tablet, a touch device, so hover-only styles stay off as on real
// hardware.
const VIEWPORTS = [
  { width: 320, touch: true, schemes: ["light"] },
  { width: 375, touch: true, schemes: ["light", "dark"] },
  { width: 768, touch: true, schemes: ["light"] },
  { width: 840, touch: false, schemes: ["light"] },
  { width: 1280, touch: false, schemes: ["light"] },
] as const;

for (const viewport of VIEWPORTS) {
  for (const colorScheme of viewport.schemes) {
    test.describe(`${viewport.width}px ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: 900 },
        colorScheme,
        isMobile: viewport.touch,
        hasTouch: viewport.touch,
      });

      for (const entry of PAGES) {
        const { name, path } = entry;
        test(`${name} looks as designed`, async ({ page, visit }) => {
          await visit(path);

          // Measured at a realistic window height, before the resize below
          const size = await documentSize(page);
          expect(size.width, "no horizontal overflow").toBe(viewport.width);

          // Chromium paints fixed elements (the skip link) in the wrong place when it
          // captures beyond the viewport, so make the window as tall as the page instead
          await fitWindowToPage(page, viewport.width, size.height);
          await repaintSticky(page);

          // Photos are masked: the site serves them re-encoded (AVIF, WebP), so their pixels
          // follow the encoder. Their size and position still show, as the masked boxes.
          await expect(page).toHaveScreenshot(
            [name, `${viewport.width}-${colorScheme}.png`],
            {
              animations: "disabled",
              caret: "hide",
              scale: "css",
              mask: [page.locator("img")],
            },
          );
        });
      }
    });
  }
}

const MAX_FIT_PASSES = 4;

/**
 * Makes the window as tall as the page. Most pages are as tall at any window height, so one pass
 * does it. The 404 fills the window (`min-height: 100svh`), so it is as tall as the window it is
 * first given and settles in one pass too, at 900px. A page that followed the window's height
 * without matching it would take more: each pass measures the page at the window it was just
 * given, until the two agree.
 */
async function fitWindowToPage(
  page: Page,
  width: number,
  height: number,
): Promise<void> {
  let fitted = height;
  for (let pass = 0; pass < MAX_FIT_PASSES; pass++) {
    await page.setViewportSize({ width, height: fitted });
    await settle(page);
    const { height: measured } = await documentSize(page);
    if (measured === fitted) return;
    fitted = measured;
  }
  throw new Error(
    `The page's height never settled: the window and the page kept following each other`,
  );
}

/**
 * The window is resized only so the whole page fits, for the capture. A sticky element keeps the
 * paint it got while the window could still scroll, which a fresh load at this size never has:
 * it left a post's "On this page" column one pixel off in some runs and not in others. Drop that
 * paint, so the page is captured as a visitor at this size would see it. Don't replace this with
 * a reload after the resize: that fixes the column but exposed another flake, the header's theme
 * glyph at 375px on the tallest post. It sat on an exact half-pixel and was rasterised with the
 * page's tiles; ThemeToggle.astro says how that was fixed. A reload has not been tried since.
 */
async function repaintSticky(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const element of document.querySelectorAll<HTMLElement>("*")) {
      if (getComputedStyle(element).position !== "sticky") continue;
      const hadStyle = element.hasAttribute("style");
      const display = element.style.display;
      element.style.display = "none";
      void element.offsetHeight;
      element.style.display = display;
      // Leave no empty `style=""` behind
      if (!hadStyle) element.removeAttribute("style");
    }
  });
  await settle(page);
}

async function documentSize(page: Page) {
  return page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
}
