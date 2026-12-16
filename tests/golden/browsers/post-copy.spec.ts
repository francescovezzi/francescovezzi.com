import type { Page } from "@playwright/test";
import {
  FEEDBACK_MS,
  FRAME_MS,
  GONE_MS,
  loadOnFakeClock,
  nextFrame,
  playOutFeedback,
} from "../../shared/clock";
import { fixturePost } from "../../shared/fixtures";
import { installProbe, readProbe } from "../../shared/probe";
import { CODE_SECTION, KITCHEN_SINK, KITCHEN_SINK_PATH } from "../expected";
import { expect, test } from "../harness";

/*
 * The copy buttons of a post (docs/spec.md §6): the link icon beside a heading and a code block's
 * Copy button, on the kitchen-sink post, whose code blocks and headings are the awkward cases: what
 * they copy, what they say, including when the browser refuses the copy and when two copies
 * overlap. They run in all four browsers, under the production CSP and Trusted Types (the probe
 * records a violation). The copy feedback lasts 1.8 s, so the tests that read it run on a fake
 * clock (tests/shared/clock.ts).
 */

/** The status region of a post: the one inside main, not the footer's */
const postStatus = (page: Page) => page.getByRole("main").getByRole("status");

/** The address of CODE_SECTION's heading, which its link copies */
const SECTION_HASH = /#the-gae-function-and-its-code$/;
/** The Copy button of the code block titled gae.py */
const copyName = "Copy code: gae.py";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(installProbe);
});

test.afterEach(async ({ page }) => {
  // Every interaction ran under the CSP and Trusted Types without a violation
  expect((await readProbe(page)).violations).toEqual([]);
});

test.describe("heading links", () => {
  test("a plain click copies the section's URL without moving the page", async ({
    page,
    visit,
  }) => {
    await loadOnFakeClock(page, () => visit(KITCHEN_SINK_PATH));
    const link = page.getByRole("link", {
      name: `Copy link to section: ${CODE_SECTION}`,
    });
    await link.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => ({
      scrollY: window.scrollY,
      history: window.history.length,
    }));

    await link.click();
    await nextFrame(page);

    await expect(link).toHaveAttribute("data-copied", "true");
    await expect(postStatus(page)).toHaveText("Link to section copied");
    // The address bar names the section; no jump, no history entry
    await expect(page).toHaveURL(SECTION_HASH);
    expect((await readProbe(page)).copied).toBe(page.url());
    expect(
      await page.evaluate(() => ({
        scrollY: window.scrollY,
        history: window.history.length,
      })),
    ).toEqual(before);

    await playOutFeedback(page, {
      shown: async () => {
        await expect(link).toHaveAttribute("data-copied", "true");
        await expect(postStatus(page)).toHaveText("Link to section copied");
      },
      gone: async () => {
        await expect(link).not.toHaveAttribute("data-copied", "true");
        await expect(postStatus(page)).toBeEmpty();
      },
    });
  });
});

test.describe("code blocks", () => {
  test("Copy puts the code on the clipboard and says so", async ({
    page,
    visit,
  }) => {
    await loadOnFakeClock(page, () => visit(KITCHEN_SINK_PATH));
    const button = page.getByRole("button", { name: copyName });
    await button.click();
    await nextFrame(page);

    await expect(postStatus(page)).toHaveText("Code copied to clipboard");
    // While the confirmation shows, the button reads "Copied"
    const done = page.getByRole("button", { name: "Copied" });
    await expect(done).toHaveAttribute("data-copied", "true");

    // The timer is the heading link's: out of time, the button reads "Copy" again
    await page.clock.runFor(GONE_MS - FRAME_MS);
    await expect(page.getByRole("button", { name: copyName })).toBeVisible();
    await expect(postStatus(page)).toBeEmpty();
  });
});

test("says so when the browser refuses a copy, of a heading link or of code", async ({
  page,
  visit,
}) => {
  await page.addInitScript(installProbe, { refuseCopy: true });
  await loadOnFakeClock(page, () => visit(KITCHEN_SINK_PATH));
  const link = page.getByRole("link", {
    name: `Copy link to section: ${CODE_SECTION}`,
  });
  const button = page.getByRole("button", { name: copyName });

  await link.click();
  await nextFrame(page);
  await expect(postStatus(page)).toHaveText(
    "Section link is in the address bar",
  );
  await expect(page).toHaveURL(SECTION_HASH);
  await expect(link).not.toHaveAttribute("data-copied", "true");

  await button.click();
  await nextFrame(page);
  await expect(postStatus(page)).toHaveText(
    "Couldn’t copy — select the code instead",
  );
  await expect(button).not.toHaveAttribute("data-copied", "true");
});

test("when two copies overlap, the latest one's message stays for its full time", async ({
  page,
  visit,
}) => {
  await loadOnFakeClock(page, () => visit(KITCHEN_SINK_PATH));
  const link = page
    .getByRole("article")
    .getByRole("link", { name: /^Copy link to section: / })
    .first();
  const button = page.getByRole("button", { name: /^Copy code/ }).first();

  // Both controls report to the one region: the later copy ends the earlier one, and its
  // message stays for its own 1.8 s
  const status = postStatus(page);
  const copied = page.locator('[data-copied="true"]');

  await link.click();
  await nextFrame(page);
  await expect(status).toHaveText("Link to section copied");
  await expect(copied).toHaveCount(1);

  // The code copy comes halfway through the link's time (a frame has run since its click)
  await page.clock.runFor(FEEDBACK_MS / 2 - FRAME_MS);
  await button.click();
  await nextFrame(page);
  await expect(status).toHaveText("Code copied to clipboard");
  // Only the latest control shows "Copied": the link's own 1.8 s are not up yet
  await expect(copied).toHaveCount(1);
  await expect(link).not.toHaveAttribute("data-copied", "true");

  // Just past the link copy's time: its feedback is over, the code copy's is not
  await page.clock.runFor(GONE_MS - FEEDBACK_MS / 2 - FRAME_MS);
  await expect(status).toHaveText("Code copied to clipboard");

  // Just past the code copy's time
  await page.clock.runFor(FEEDBACK_MS / 2);
  await expect(status).toBeEmpty();
  await expect(copied).toHaveCount(0);
});

/** The code blocks of a post as its Markdown has them: the title, if any, and the exact code */
function codeBlocksOf(markdown: string) {
  return [
    ...markdown.matchAll(/^```\w+(?: title="([^"]*)")?\n([\s\S]*?)\n```$/gm),
  ].map(([, title, code = ""]) => ({ title, code }));
}

test("every Copy button copies its block exactly as the Markdown has it", async ({
  page,
  visit,
}) => {
  await visit(KITCHEN_SINK_PATH);
  const blocks = codeBlocksOf(fixturePost(KITCHEN_SINK));
  // The parser found every block the page has, so it can't pass by finding none
  await expect(page.getByRole("button", { name: /^Copy code/ })).toHaveCount(
    blocks.length,
  );

  // Compared with the source, not with the page's own text: a double-escaped < would match itself
  for (const { title, code } of blocks) {
    await page
      .getByRole("button", {
        name: title ? `Copy code: ${title}` : "Copy code",
        exact: true,
      })
      .click();
    await expect
      .poll(async () => (await readProbe(page)).copied, {
        message: `the copied code of ${title ?? "the untitled block"}`,
      })
      .toBe(code);
  }
});

test("a repeated sub-section name gets an address of its own", async ({
  page,
  visit,
}) => {
  await visit(KITCHEN_SINK_PATH);
  const links = page.getByRole("link", {
    name: "Copy link to section: Example",
    exact: true,
  });
  await expect(links).toHaveCount(2);
  await expect(links.first()).toHaveAttribute("href", "#example");
  await expect(links.last()).toHaveAttribute("href", "#example-1");

  await links.last().click();

  await expect(page).toHaveURL(/#example-1$/);
});
