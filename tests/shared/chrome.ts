import type { Page } from "@playwright/test";

/*
 * The colour of the browser's own chrome (an address bar, a status bar) against the colour the page
 * paints at its top, both as the hex a visitor's screen shows. That is the header's band, which the
 * chrome continues, or the page's own colour where there is no header (the 404). A colour is read
 * as the browser draws it: a canvas takes the computed `oklch()` as it is and converts it to sRGB, so no test
 * works a colour out and none names one.
 */

/** The `content` of the page's `<meta name="theme-color">`, as the page set it */
export function themeColor(page: Page): Promise<string | null> {
  return page.locator('meta[name="theme-color"]').getAttribute("content");
}

/** A computed colour property of the first element matching `selector`, as sRGB hex in lower case */
function painted(
  page: Page,
  selector: string,
  property: string,
): Promise<string> {
  return page.evaluate(
    (target) => {
      const element = document.querySelector(target.selector);
      if (!element) {
        throw new Error(`Nothing on the page matches ${target.selector}`);
      }
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser has no 2D canvas");
      context.fillStyle = getComputedStyle(element).getPropertyValue(
        target.property,
      );
      context.fillRect(0, 0, 1, 1);
      const [red = 0, green = 0, blue = 0] = context.getImageData(
        0,
        0,
        1,
        1,
      ).data;
      return `#${[red, green, blue]
        .map((channel) => channel.toString(16).padStart(2, "0"))
        .join("")}`;
    },
    { selector, property },
  );
}

/** The colour behind everything on the page, as sRGB hex in lower case */
export function paintedBackground(page: Page): Promise<string> {
  return painted(page, "body", "background-color");
}

/** The colour of the site header's band, as sRGB hex in lower case; the page must have a header */
export function paintedHeader(page: Page): Promise<string> {
  return painted(page, "body > header", "background-color");
}
