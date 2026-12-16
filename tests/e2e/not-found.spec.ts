import { expect, test } from "@playwright/test";

/*
 * The 404 page answers every unknown path, at any depth (docs/spec.md §12), so its stylesheet, fonts
 * and links are root-relative: a relative URL would resolve against the missing path and break
 * one level down. It is the same file at every path, so the deepest one stands for all. It is a
 * scene of its own, a night sky with a TV and one way home, with no header and no footer. Its look
 * is the golden screenshots'; this is the part only a built site can show.
 */

const DEEPEST_PATH = "/a/b/c/d/e/";

test(`${DEEPEST_PATH} is the 404 page, styled, with every asset loaded and a way home`, async ({
  page,
}) => {
  const failed: string[] = [];
  page.on("response", (response) => {
    // The page itself is the 404; anything else that fails is a broken asset
    if (response.status() >= 400 && !response.request().isNavigationRequest()) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });

  const response = await page.goto(DEEPEST_PATH);
  expect(response?.status()).toBe(404);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Not Found");
  await page.evaluate(() => document.fonts.ready);

  // The display face comes from the stylesheet: without it the h1 is the browser's serif
  await expect(title).toHaveCSS("font-family", /Lora/);
  expect(failed, "failed requests").toEqual([]);

  // A relative URL is the bug this guards against, whether or not the browser asks for it
  const resources = await page
    .locator("link[href], script[src]")
    .evaluateAll((elements) =>
      elements.map(
        (element) =>
          element.getAttribute("href") ?? element.getAttribute("src") ?? "",
      ),
    );
  expect(resources.length, "head resources").toBeGreaterThan(0);
  for (const url of resources) {
    expect.soft(url, "root-relative or absolute").toMatch(/^(\/(?!\/)|https:)/);
  }

  // The way home works from the deepest path. That the page's links exist is `pnpm links`'
  await page
    .getByRole("main")
    .getByRole("link", { name: "Go back home" })
    .click();
  await expect(page).toHaveURL("/");
});

test("the way home brightens under a pointer, in place", async ({ page }) => {
  await page.goto(DEEPEST_PATH);
  const link = page
    .getByRole("main")
    .getByRole("link", { name: "Go back home" });
  const colour = () => link.evaluate((el) => getComputedStyle(el).color);
  const resting = await colour();
  const box = await link.boundingBox();

  await link.hover();
  await expect.poll(colour).not.toBe(resting);
  expect(await link.boundingBox(), "it doesn't move").toEqual(box);
});

// The golden screenshots capture the 404 in a 900px-high window, so they pin where the scene sits
// in it (a third of the way down); only a window of another height shows that it fills that one too.
const WINDOWS = [
  { width: 1280, height: 720 },
  { width: 375, height: 700 },
];

for (const { width, height } of WINDOWS) {
  test(`fills a ${width}×${height} window with the scene`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(DEEPEST_PATH);
    const main = await page.getByRole("main").boundingBox();
    // A pixel of slack for the rounding of a fractional height
    expect(main?.height, "the scene's height").toBeGreaterThanOrEqual(
      height - 1,
    );
    await expect(
      page.getByRole("link", { name: "Go back home" }),
    ).toBeInViewport({ ratio: 1 });
  });
}
