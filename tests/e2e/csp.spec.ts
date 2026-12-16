import { expect, test } from "@playwright/test";
import { sitePages } from "../shared/pages";
import { installProbe, readProbe } from "../shared/probe";

/*
 * Every page of the site loads under the production CSP and Trusted Types (public/_headers)
 * without a violation, a script error or a console error, and holds no inline code or style the
 * policy would block. The post pages are one template: the golden specs drive them under the same
 * policy, and their probe records a violation too. The headers the server sends are
 * tests/build/headers.spec.ts's.
 */

for (const { path, status } of sitePages()) {
  test(`${path} loads cleanly under the CSP`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      // Chromium logs the 404 route's own status as an error; that one is expected
      if (status === 404 && /status of 404/.test(message.text())) return;
      errors.push(message.text());
    });
    await page.addInitScript(installProbe);

    const res = await page.goto(path);
    expect(res?.status()).toBe(status);
    await page.evaluate(() => document.fonts.ready);

    expect
      .soft((await readProbe(page)).violations, "CSP violations")
      .toEqual([]);
    expect.soft(errors, "script and console errors").toEqual([]);

    // Clearer failure than a CSP violation if Astro starts inlining again.
    // JSON-LD is a data block, never executed, so CSP does not apply to it.
    await expect
      .soft(page.locator('script:not([src]):not([type="application/ld+json"])'))
      .toHaveCount(0);
    await expect.soft(page.locator("style, [style]")).toHaveCount(0);
  });
}
