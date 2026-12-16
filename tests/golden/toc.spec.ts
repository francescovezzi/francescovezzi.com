import {
  ACCENTED_SECTION,
  KITCHEN_SINK_PATH,
  KITCHEN_SINK_SECTIONS,
} from "./expected";
import { expect, test } from "./harness";

/*
 * "On this page" (docs/spec.md §6) on the kitchen-sink post, the fixture post with four sections:
 * a sticky column from 1024px with a scroll spy, a disclosure below it, and a heading that lands
 * on the scroll margin line.
 */

/** The line a section's heading lands on: --anchor-top */
const ANCHOR_TOP = 64;

test.describe("from 1024px: a sticky column", () => {
  test.use({
    viewport: { width: 1280, height: 900 },
    // Scrolls instantly, so the tests don't wait on a glide
    reducedMotion: "reduce",
  });

  test("marks the section being read as the page scrolls", async ({
    page,
    visit,
  }) => {
    await visit(KITCHEN_SINK_PATH);
    const toc = page.getByRole("navigation", { name: "On this page" });
    const links = toc.getByRole("link");
    // Nothing is current above the first section
    await expect(links).toHaveCount(KITCHEN_SINK_SECTIONS.length);
    for (const link of await links.all()) {
      await expect(link).not.toHaveAttribute("aria-current");
    }

    // Each heading, in turn, a little above the reading line (a quarter of the window)
    for (const [index, name] of KITCHEN_SINK_SECTIONS.entries()) {
      await page
        .getByRole("heading", { name, level: 2, exact: true })
        .evaluate((heading) =>
          window.scrollTo(
            0,
            heading.getBoundingClientRect().top + window.scrollY - 150,
          ),
        );
      for (const [other, link] of (await links.all()).entries()) {
        if (other === index) {
          await expect(link).toHaveAttribute("aria-current", "location");
        } else {
          await expect(link).not.toHaveAttribute("aria-current");
        }
      }
    }
  });

  test.describe("in a window too tall for the last sections to reach the reading line", () => {
    // The post ends before its last two headings can scroll up to a quarter of a 2000px window
    test.use({ viewport: { width: 1280, height: 2000 } });

    test("marks the section a click jumps to, and the last one at the end of the post", async ({
      page,
      visit,
    }) => {
      await visit(KITCHEN_SINK_PATH);
      const links = page
        .getByRole("navigation", { name: "On this page" })
        .getByRole("link");
      const expectMarked = async (marked: number) => {
        for (const [index, link] of (await links.all()).entries()) {
          if (index === marked) {
            await expect(link).toHaveAttribute("aria-current", "location");
          } else {
            await expect(link).not.toHaveAttribute("aria-current");
          }
        }
      };

      // The jump ends at the bottom of the page, short of the line: the clicked entry stays marked
      const jumped = page.evaluate(
        () =>
          new Promise((resolve) => {
            window.addEventListener(
              "scrollend",
              () => requestAnimationFrame(resolve),
              { once: true },
            );
          }),
      );
      await links.getByText(ACCENTED_SECTION).click();
      await jumped;
      await expectMarked(2);

      // Up a little, the section whose heading is above the line is marked; at the end, the last
      await page.mouse.move(640, 1000);
      await page.mouse.wheel(0, -300);
      await expectMarked(1);
      await page.keyboard.press("End");
      await expectMarked(3);
    });
  });

  test("stays in view while the post scrolls", async ({ page, visit }) => {
    await visit(KITCHEN_SINK_PATH);
    const toc = page.getByRole("navigation", { name: "On this page" });
    // Well into the body, whatever the header and the dateline above it add up to
    const top = await toc.evaluate(
      (nav) => nav.getBoundingClientRect().top + window.scrollY,
    );
    await page.evaluate((y) => window.scrollTo(0, y + 400), top);
    // Sticky at --anchor-top
    await expect
      .poll(async () => (await toc.boundingBox())?.y)
      .toBe(ANCHOR_TOP);
  });
});

// A phone, and a window just under the column's 1024px: the disclosure, "Contents". That it starts
// closed and opens on a click is post-toc-jumps.spec.ts's, in the phone browsers
for (const width of [600, 1000]) {
  test.describe(`at ${width}px: a disclosure with Reduce Motion`, () => {
    test.use({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });

    test("opens at once, with every entry in view, instead of easing open", async ({
      page,
      visit,
    }) => {
      await visit(KITCHEN_SINK_PATH);
      const toc = page.getByRole("navigation", { name: "Contents" });
      await toc.getByText("Contents").click();

      // Two frames after the click an easing box is still short of its last entry
      const lastEntryClipped = await toc.evaluate(async (nav) => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const last = [...nav.querySelectorAll("a")].at(-1);
        return (
          (last?.getBoundingClientRect().bottom ?? 0) >
          nav.getBoundingClientRect().bottom
        );
      });
      expect(lastEntryClipped).toBe(false);
    });
  });
}

test("a link to a section lands its heading below the top edge", async ({
  page,
  visit,
}) => {
  await visit(KITCHEN_SINK_PATH);
  const toc = page.getByRole("navigation", { name: "On this page" });
  // The address as the entry has it: a heading with an accent is percent-encoded
  const href =
    (await toc
      .getByRole("link", { name: ACCENTED_SECTION })
      .getAttribute("href")) ?? "";
  await page.goto(new URL(href, page.url()).href);
  const heading = page.getByRole("heading", {
    name: ACCENTED_SECTION,
    level: 2,
    exact: true,
  });
  await expect
    .poll(async () => (await heading.boundingBox())?.y)
    .toBeCloseTo(ANCHOR_TOP, 0);
});
