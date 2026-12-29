import sharp from "sharp";
import { KITCHEN_SINK_PATH, POSTS, KITCHEN_SINK } from "./expected";
import { expect, test } from "./harness";

/*
 * A `:::figure` in a post (docs/spec.md §4, §8), on the kitchen-sink post: a figure with a caption
 * and a taller one without. The Markdown that refuses a bad figure is tests/unit/post-markdown.spec.ts's;
 * the figure's look is the screenshots'; its place in the feed is feed.spec.ts's.
 */

const figures = POSTS.find(({ slug }) => slug === KITCHEN_SINK)?.figures ?? [];
const [WITH_CAPTION, WITHOUT_CAPTION] = figures;
const CAPTION = WITH_CAPTION?.caption;
if (!WITH_CAPTION || CAPTION === undefined || !WITHOUT_CAPTION) {
  throw new Error(
    "the kitchen-sink fixture has a figure with a caption and one without",
  );
}

/** The paragraph right before the first figure: where the text column's edge is */
const TEXT_BEFORE = "A figure is a picture with an optional caption";

test("a figure is a picture a screen reader can name, with its caption, as wide as the text", async ({
  page,
  visit,
}) => {
  await visit(KITCHEN_SINK_PATH);

  const captioned = page.getByRole("figure", { name: CAPTION });
  await expect(captioned).toBeVisible();
  await expect(captioned.locator("figcaption")).toHaveText(CAPTION);
  const picture = captioned.getByRole("img", { name: WITH_CAPTION.alt });
  await expect(picture).toBeVisible();
  // A broken file has an alt text and no pixels
  expect(
    await picture.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);

  // A figure with no caption is the picture alone
  const bare = page.getByRole("img", { name: WITHOUT_CAPTION.alt });
  await expect(bare).toBeVisible();
  await expect(bare.locator("xpath=..").locator("figcaption")).toHaveCount(0);

  // It fills the column the text sits in: the paragraph's edge on the left, and on a window
  // wide enough, the column's 640px
  const text = await page.getByText(TEXT_BEFORE).boundingBox();
  const box = await picture.boundingBox();
  const viewport = page.viewportSize();
  expect(text, "the text before the figure").not.toBeNull();
  expect(box, "the picture").not.toBeNull();
  expect(viewport, "the window").not.toBeNull();
  if (text && box && viewport) {
    expect(box.x, "the picture starts at the text's edge").toBeCloseTo(
      text.x,
      0,
    );
    expect(box.width, "the picture is the column wide").toBeCloseTo(
      Math.min(640, viewport.width - 2 * text.x),
      0,
    );
  }
});

/** What each screen should be sent: the smallest file that is sharp in the room the picture has */
const SCREENS = [
  {
    name: "a laptop screen",
    viewport: { width: 1280, height: 800 },
    scale: 1,
    sent: 640,
  },
  {
    name: "a high-density phone",
    viewport: { width: 375, height: 667 },
    scale: 2,
    sent: 960,
  },
] as const;

for (const { name, viewport, scale, sent } of SCREENS) {
  test.describe(name, () => {
    test.use({ viewport, deviceScaleFactor: scale });

    test(`downloads one WebP file, ${sent}px wide, and not the largest`, async ({
      page,
    }) => {
      // The files the picture's address names, as they arrive. Not `visit`: it makes every image
      // eager, which the page didn't ask for
      const downloads: Buffer[] = [];
      page.on("response", async (response) => {
        if (/\/_astro\/learning-curve\.[^/]+\.webp$/.test(response.url())) {
          downloads.push(await response.body());
        }
      });
      await page.goto(KITCHEN_SINK_PATH);
      const picture = page.getByRole("img", { name: WITH_CAPTION.alt });
      await picture.scrollIntoViewIfNeeded();
      await expect
        .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete))
        .toBe(true);

      await expect.poll(() => downloads.length).toBe(1);
      expect((await sharp(downloads[0]).metadata()).width).toBe(sent);
      // The page asks the browser to wait until the reader nears the picture, and to decode it off
      // the main thread: a picture the reader never reaches costs nothing
      await expect(picture).toHaveAttribute("loading", "lazy");
      await expect(picture).toHaveAttribute("decoding", "async");
    });
  });
}

test.describe("in the dark appearance", () => {
  test.use({ colorScheme: "dark" });

  // The taller figure is exported with no background: dark lines, meant for a white sheet
  test("a figure with a transparent background sits on white, so its dark lines can be read", async ({
    page,
    visit,
  }) => {
    await visit(KITCHEN_SINK_PATH);
    const picture = page.getByRole("img", { name: WITHOUT_CAPTION.alt });
    await picture.scrollIntoViewIfNeeded();
    const { data, info } = await sharp(await picture.screenshot())
      .raw()
      .toBuffer({ resolveWithObject: true });

    // A point inside the picture's margin, where it has nothing: the page's dark would show here
    const offset = (20 * info.width + 20) * info.channels;
    expect([...data.subarray(offset, offset + 3)]).toEqual([255, 255, 255]);
  });
});

test("the text below a figure doesn't move when its picture arrives", async ({
  page,
}) => {
  // Holds every image back, so the page is laid out the way it is while they travel
  let release: () => void = () => {};
  const arrive = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/_astro\/.*\.(webp|avif|jpg)$/, async (route) => {
    await arrive;
    await route.continue();
  });

  // Not `visit`, which loads every image before it measures anything
  await page.goto(KITCHEN_SINK_PATH, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);
  const after = page.getByText("The text carries on after a figure");
  await expect(after).toBeVisible();
  const picture = page.getByRole("img", { name: WITH_CAPTION.alt });
  expect(
    await picture.evaluate((img: HTMLImageElement) => img.complete),
    "the picture is still on its way",
  ).toBe(false);
  const waiting = await after.boundingBox();

  release();
  await expect
    .poll(() =>
      picture.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    )
    .toBe(true);
  const bare = page.getByRole("img", { name: WITHOUT_CAPTION.alt });
  await expect
    .poll(() =>
      bare.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    )
    .toBe(true);

  expect(
    (await after.boundingBox())?.y,
    "the text's place after the pictures arrived",
  ).toBe(waiting?.y);
});
