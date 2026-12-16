import { settle } from "../shared/render";
import { expect, test } from "./harness";

/*
 * The header is a strip of sky (docs/spec.md §5): its band, the clouds hanging from it and, at
 * night from 821px, six still stars in its middle. Every full-page screenshot shows the band and
 * the clouds, but the stars show in no other: the dark appearance is captured at 375px, where
 * they are left out, so this takes the header's own corner at the desktop width, at night.
 */

test.use({
  viewport: { width: 1280, height: 900 },
  colorScheme: "dark",
});

test("the header at night on a wide screen shows its stars under the clouds", async ({
  page,
  visit,
}) => {
  await visit("/");
  await settle(page);
  const header = await page.getByRole("banner").boundingBox();
  expect(header, "the header is drawn").not.toBeNull();
  // The header and the clouds that hang from it (at most 34px), and the page's first air below
  await expect(page).toHaveScreenshot(["header", "1280-dark.png"], {
    animations: "disabled",
    caret: "hide",
    scale: "css",
    clip: {
      x: 0,
      y: 0,
      width: 1280,
      height: Math.ceil(header?.height ?? 0) + 40,
    },
  });
});
