import { expect, test, type Page } from "@playwright/test";

/*
 * The appearance toggle (docs/spec.md §6): it switches the theme, renames itself, remembers the
 * choice, and follows the OS until a choice is made. Without storage (privacy settings, a
 * sandboxed frame) the choice lasts until the page unloads.
 */

test.use({ colorScheme: "light" });

/**
 * Changes the OS setting and resolves once the page has handled the change. The listener is
 * added after theme.js's, so it runs after it: nothing is asserted before the page could react,
 * which would let a stale theme pass for a held one.
 */
async function setOsTheme(page: Page, colorScheme: "light" | "dark") {
  const handled = await page.evaluateHandle(() => {
    const os = window.matchMedia("(prefers-color-scheme: dark)");
    return {
      changed: new Promise<void>((resolve) => {
        os.addEventListener("change", () => resolve(), { once: true });
      }),
    };
  });
  await page.emulateMedia({ colorScheme });
  await handled.evaluate(({ changed }) => changed);
}

test.describe("with storage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("the toggle switches the theme, renames itself and remembers the choice", async ({
    page,
  }) => {
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");

    await page
      .getByRole("button", { name: "Switch to dark appearance" })
      .click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(
      page.getByRole("button", { name: "Switch to light appearance" }),
    ).toHaveAttribute("title", "Switch to light appearance");
    expect(await page.evaluate(() => localStorage.getItem("fv-theme"))).toBe(
      "dark",
    );

    // The choice survives a reload, and is in place before the first paint
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");

    // Back to what the OS prefers: the saved choice goes, and the OS leads again
    await page
      .getByRole("button", { name: "Switch to light appearance" })
      .click();
    await expect(html).toHaveAttribute("data-theme", "light");
    expect(
      await page.evaluate(() => localStorage.getItem("fv-theme")),
    ).toBeNull();
  });

  test("a choice made in another tab shows at once on the page open in this one", async ({
    page,
  }) => {
    const html = page.locator("html");
    const other = await page.context().newPage();
    await other.goto("/about/");

    await other
      .getByRole("button", { name: "Switch to dark appearance" })
      .click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    // The toggle names the next theme, and a click on it is seen in the other tab too
    await page
      .getByRole("button", { name: "Switch to light appearance" })
      .click();
    await expect(other.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("a page Back brings back from the back/forward cache shows the choice made since", async ({
    page,
  }) => {
    // The browsers Playwright drives never restore a page from that cache, so this does what a
    // restore leaves: a choice saved on another page while this one was away, then the pageshow
    // that brings it back
    await page.evaluate(() => {
      localStorage.setItem("fv-theme", "dark");
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(
      page.getByRole("button", { name: "Switch to light appearance" }),
    ).toBeVisible();
  });

  test("with no choice made, the theme follows the OS setting live", async ({
    page,
  }) => {
    const html = page.locator("html");
    await setOsTheme(page, "dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(
      page.getByRole("button", { name: "Switch to light appearance" }),
    ).toBeVisible();
    await setOsTheme(page, "light");
    await expect(html).toHaveAttribute("data-theme", "light");
  });
});

test.describe("with storage blocked", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("Storage is blocked", "SecurityError");
        },
      });
    });
    await page.goto("/");
  });

  test("the toggle still switches the theme, a choice holds when the OS setting changes, and back to the OS's", async ({
    page,
  }) => {
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");

    await page
      .getByRole("button", { name: "Switch to dark appearance" })
      .click();
    await expect(html).toHaveAttribute("data-theme", "dark");

    // The OS comes to the reader's choice and leaves it again: the choice stays
    await setOsTheme(page, "dark");
    await setOsTheme(page, "light");
    await expect(html).toHaveAttribute("data-theme", "dark");

    await page
      .getByRole("button", { name: "Switch to light appearance" })
      .click();
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(
      page.getByRole("button", { name: "Switch to dark appearance" }),
    ).toBeVisible();
  });
});
