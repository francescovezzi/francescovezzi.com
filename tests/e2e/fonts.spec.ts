import { expect, test } from "@playwright/test";
import { sitePages } from "../shared/pages";

/*
 * The faces a page preloads are the ones its first screen draws, and no others (docs/spec.md §8):
 * Lora 400 where the intro is (Home, Writing), Lora 500 where the h1 is (About, a post, the 404),
 * Google Sans 400 under the nav, Nunito 800 under the wordmark. A face that is drawn and not
 * preloaded swaps in late; one that is preloaded and not drawn is a wasted request and a console
 * warning. Nothing but this ties each page's preloads to its faces. That every page is set in the
 * site's faces, with every webfont loaded, is tests/golden/fonts.spec.ts's, on every layout.
 */

/** Each preloadable face: its file in Fontsource's naming, and what the browser calls it */
const FACES = [
  { file: "lora-latin-400-normal", family: "Lora", weight: "400" },
  { file: "lora-latin-500-normal", family: "Lora", weight: "500" },
  {
    file: "google-sans-latin-400-normal",
    family: "Google Sans",
    weight: "400",
  },
  { file: "nunito-latin-800-normal", family: "Nunito", weight: "800" },
] as const;

for (const { path } of sitePages()) {
  test(`${path} preloads each webfont exactly when it draws text in it`, async ({
    page,
  }) => {
    await page.goto(path);
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((face) => face.status === "loaded" && face.style === "normal")
        .map((face) => ({
          family: face.family.replace(/^["']|["']$/g, ""),
          weight: face.weight,
        }));
    });
    const preloads = await page
      .locator('link[rel="preload"][as="font"]')
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute("href") ?? ""),
      );

    for (const { file, family, weight } of FACES) {
      const drawn = loaded.some(
        (face) => face.family === family && face.weight === weight,
      );
      const preloaded = preloads.some((href) => href.includes(file));
      expect
        .soft(
          preloaded,
          drawn
            ? `the page draws text in ${family} ${weight}, so it preloads the face: without it the first line swaps fonts late`
            : `the page preloads ${family} ${weight} and draws nothing in it: the request is wasted`,
        )
        .toBe(drawn);
    }
  });
}
