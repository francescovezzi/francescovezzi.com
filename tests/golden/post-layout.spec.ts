import type { Locator, Page } from "@playwright/test";
import { KITCHEN_SINK_PATH, pathOfPost, PLAIN } from "./expected";
import { expect, test } from "./harness";

/*
 * Where a post sits in the window (docs/spec.md §6, "On this page"). From 1024px a post with "On
 * this page" keeps its text on the wordmark's edge, with the list in the track on the right; a post
 * without it has no right track, so its text sits in the middle of the window and its title, lead
 * and dates centre their text, over a body that still reads from the left. Below 1024px every post
 * is one column on the wordmark's edge.
 *
 * The screenshots show each layout at 1280px (docs/testing.md); this holds what they can't: the
 * width where one turns into the other, and a window wider than the frame. The layout follows the
 * window's width and one engine's grid and media query are another's, so it runs in Chromium.
 *
 * It measures where the text is drawn, not where its box is: a centred title and a left-aligned one
 * share the same box.
 */

const PLAIN_PATH = pathOfPost(PLAIN);

/** The reading column: 40rem, 640px at the default size */
const COLUMN = 640;

/** A pixel of slack for the rounding of a centred line */
const SLACK = 1;

/** The first glyph, the last, and the middle of the lines of an element's text */
async function textSpan(locator: Locator) {
  return locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const { left, right } = range.getBoundingClientRect();
    return { left, right, centre: (left + right) / 2 };
  });
}

/** The page's blocks of a post, by what they are */
function parts(page: Page) {
  const main = page.getByRole("main");
  return {
    wordmark: page
      .getByRole("banner")
      .getByRole("link", { name: "Francesco Vezzi" }),
    title: main.getByRole("heading", { level: 1 }),
    // The paragraph under the title; the post's text follows it
    lead: main.getByRole("paragraph").first(),
    date: main.locator("time").first(),
    firstSection: main.getByRole("heading", { level: 2 }).first(),
    keepReading: main.getByRole("heading", { name: "Keep reading" }),
    toc: page.getByRole("navigation", { name: "On this page" }),
  };
}

/**
 * Every block starts on one edge: the wordmark's, which the page is aligned to. `date` is the
 * dateline: a bare day, or, on a post that was updated, the label that starts the first of two.
 */
async function expectOneColumnOnTheWordmarksEdge(page: Page, date: Locator) {
  const { wordmark, title, lead, firstSection, keepReading } = parts(page);
  const edge = (await wordmark.boundingBox())?.x ?? NaN;
  for (const [name, block] of Object.entries({
    title,
    lead,
    date,
    "the first section": firstSection,
    "Keep reading": keepReading,
  })) {
    expect
      .soft(
        (await textSpan(block)).left,
        `${name} starts on the wordmark's edge`,
      )
      .toBeCloseTo(edge, 0);
  }
}

// A post without "On this page": the plain post. Both sides of the 1024px switch, and a window wider
// than the site's frame (the screenshots show it at 1280px)
test.describe("a post without “On this page”", () => {
  test.describe("below 1024px", () => {
    test.use({ viewport: { width: 1023, height: 900 } });

    test("is one column on the wordmark's edge, as a post with a list is", async ({
      page,
      visit,
    }) => {
      await visit(PLAIN_PATH);
      await expectOneColumnOnTheWordmarksEdge(page, parts(page).date);
    });
  });

  for (const width of [1024, 1920]) {
    test.describe(`at ${width}px`, () => {
      test.use({ viewport: { width, height: 900 } });

      test("centres the title, lead and dates over a left-aligned column in the middle", async ({
        page,
        visit,
      }) => {
        await visit(PLAIN_PATH);
        const { title, lead, date, firstSection, keepReading } = parts(page);
        for (const [name, block] of Object.entries({ title, lead, date })) {
          expect
            .soft(
              Math.abs((await textSpan(block)).centre - width / 2),
              `the ${name} is centred in the window`,
            )
            .toBeLessThanOrEqual(SLACK);
        }
        // The column is the width the text has everywhere, with as much room either side
        const left = width / 2 - COLUMN / 2;
        for (const [name, block] of Object.entries({
          "the text": firstSection,
          "Keep reading": keepReading,
        })) {
          expect
            .soft((await textSpan(block)).left, `${name} starts at the column`)
            .toBeCloseTo(left, 0);
        }
      });
    });
  }
});

// A post with "On this page": the kitchen-sink post. It doesn't centre at the width where the other does
test.describe("a post with “On this page”", () => {
  test.use({ viewport: { width: 1024, height: 900 } });

  test("keeps its title block and text on the wordmark's edge, the list to the right of them", async ({
    page,
    visit,
  }) => {
    await visit(KITCHEN_SINK_PATH);
    await expectOneColumnOnTheWordmarksEdge(
      page,
      page.getByRole("main").getByText(/^Published\s/),
    );

    const { firstSection, toc } = parts(page);
    const text = await textSpan(firstSection);
    const list = await toc.boundingBox();
    expect(
      list?.x,
      "the list is beside the column, not over it",
    ).toBeGreaterThanOrEqual(text.left + COLUMN);
  });
});
