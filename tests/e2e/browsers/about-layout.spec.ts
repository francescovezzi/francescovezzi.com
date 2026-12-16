import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForRender } from "../../shared/render";

/*
 * Where About's portrait goes in a real window (docs/spec.md §5). The golden screenshots size the
 * window to the page and stop at five widths, so they show neither a window's height (a phone on
 * its side) nor the widths between two captures. `svh`, the height query and the grid placement
 * are what an engine could draw differently (iOS Safari's `svh` above all), so it runs in all four
 * browsers. The About page's content and its DOM order are about.spec.ts's.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/about/");
});

/** The element's box in the window's coordinates: the page is not scrolled */
async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not drawn");
  return {
    ...found,
    right: found.x + found.width,
    bottom: found.y + found.height,
  };
}

const portraitOf = (page: Page) =>
  page
    .getByRole("main")
    .getByRole("img", { name: "Portrait of Francesco Vezzi" });
const titleOf = (page: Page) =>
  page.getByRole("main").getByRole("heading", { level: 1 });

/** The portrait ends above the title and starts on its leading edge: the one column's order */
async function expectPortraitAboveTitle(page: Page) {
  const face = await box(portraitOf(page));
  const title = await box(titleOf(page));
  expect(face.bottom, "the portrait ends above the title").toBeLessThanOrEqual(
    title.y,
  );
  expect(face.x, "leading-aligned with the title").toBeCloseTo(title.x, 0);
}

// [width, height, columns, the portrait's width]. A boundary of the CSS is in the table on both
// sides, and a width the CSS scales with in the middle:
// - One column up to 1023px wide, and under 600px wide however short the window: the portrait
//   first, 144px on a phone and up to 200px on a tablet.
// - Two columns from 1024px, and from 600px in a window under 480px high (a phone on its side): the
//   text in the reading column, the portrait in a track on the right, 144px in a short window, 208px
//   at 1024px and 312px from 1128px, where the frame stops growing.
const WINDOWS = [
  [599, 479, 1, 144], // under 600px a short window keeps one column, and the title is below the first screen
  [820, 480, 1, 144], // the shortest window of one column: only the `svh` term keeps the title on screen
  [1023, 900, 1, 200], // the widest of one column
  [600, 360, 2, 144], // the narrowest window of two
  [844, 390, 2, 144], // a phone on its side
  [1000, 470, 2, 144], // a short desktop window: a track wider than the portrait, which keeps the right edge
  [1024, 900, 2, 208], // where the desktop's two columns begin
  [1128, 900, 2, 312], // where the frame stops growing
] as const;

for (const [width, height, columns, portrait] of WINDOWS) {
  test(`${width}×${height}: ${columns === 1 ? "one column, the portrait above the title" : "two columns, the portrait on the right edge"}, ${portrait}px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await waitForRender(page);
    const face = await box(portraitOf(page));
    const title = await box(titleOf(page));
    expect(face.width, "portrait width").toBeCloseTo(portrait, 0);

    if (columns === 1) {
      await expectPortraitAboveTitle(page);
      // A short window is the exception: the title is then below the first screen
      if (height >= 480)
        await expect(titleOf(page)).toBeInViewport({ ratio: 1 });
      return;
    }

    // The frame has the same margin either side: the portrait ends as far from the page's right
    // edge as the title starts from its left
    const pageWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(pageWidth - face.right, "right margin").toBeCloseTo(title.x, 0);
    // The title and the whole portrait are on the first screen, side by side
    await expect(titleOf(page)).toBeInViewport({ ratio: 1 });
    await expect(portraitOf(page)).toBeInViewport({ ratio: 1 });

    // Every title and paragraph is in the reading column, left of the portrait, on the title's edge
    for (const element of await page.getByRole("main").locator("h1, p").all()) {
      const text = await box(element);
      expect.soft(text.x, "text left edge").toBeCloseTo(title.x, 0);
      expect
        .soft(text.right, "text ends before the portrait")
        .toBeLessThan(face.x);
      expect
        .soft(text.width, "the reading column's width")
        .toBeLessThanOrEqual(640.5);
    }
  });
}
