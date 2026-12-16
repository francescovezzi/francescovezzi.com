import { expect, test } from "@playwright/test";
import { paintedBackground, paintedHeader, themeColor } from "../shared/chrome";
import { sitePages } from "../shared/pages";

/*
 * The browser's own chrome (the address bar on a phone, the status bar of an installed app) is
 * drawn in the colour of the page's top edge, so it doesn't show as a band of another colour above
 * the page (docs/spec.md §6, §7). On a page with the header that is the header's band, the sky,
 * which the chrome continues; the 404 has no header, and its night sky is its own top. The page
 * sets the chrome's colour from theme.js and the manifest names it again; the band's colour is a
 * token. They are three copies of one colour, and a token that moved alone would leave a band, so
 * each is held here to what the page paints.
 */

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`with the ${colorScheme} appearance`, () => {
    test.use({ colorScheme });

    // Every page: the site's own, and the 404, whose night sky is the same in both appearances
    for (const { path, status } of sitePages()) {
      test(`${path} draws the browser's chrome in the colour of its top edge`, async ({
        page,
      }) => {
        await page.goto(path);
        expect((await themeColor(page))?.toLowerCase()).toBe(
          status === 404
            ? await paintedBackground(page)
            : await paintedHeader(page),
        );
      });
    }
  });
}

test.describe("on a page that follows the visitor's choice", () => {
  test.use({ colorScheme: "light" });

  test("the chrome follows the header when the appearance is switched", async ({
    page,
  }) => {
    await page.goto("/");
    const light = await paintedHeader(page);
    await page
      .getByRole("button", { name: "Switch to dark appearance" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // The page fades to the new colour in a View Transition, so wait for it
    await expect.poll(() => paintedHeader(page)).not.toBe(light);
    expect((await themeColor(page))?.toLowerCase()).toBe(
      await paintedHeader(page),
    );
  });

  test("the manifest names the light header's colour for an installed app, and the page's for its splash", async ({
    page,
  }) => {
    await page.goto("/");
    const href = await page
      .locator('link[rel="manifest"]')
      .getAttribute("href");
    expect(href, "the manifest the head names").not.toBeNull();
    const manifest = (await (await page.request.get(href ?? "")).json()) as {
      theme_color: string;
      background_color: string;
    };

    expect(manifest.theme_color.toLowerCase(), "theme_color").toBe(
      await paintedHeader(page),
    );
    expect(manifest.background_color.toLowerCase(), "background_color").toBe(
      await paintedBackground(page),
    );
  });
});
