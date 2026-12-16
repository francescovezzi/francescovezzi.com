import { installProbe, readProbe } from "../../shared/probe";
import { KITCHEN_SINK_PATH, KITCHEN_SINK_SECTIONS } from "../expected";
import { expect, test } from "../harness";

/*
 * "On this page" (docs/spec.md §6) on the kitchen-sink post, in all four browsers: every entry jumps
 * to its section, focuses the heading, names it in the address bar, marks itself current and adds
 * no history entry, whether the heading has an accent in its address or wraps in its row. A
 * desktop window shows the sticky column and a phone the disclosure, so the same test covers both
 * forms. Where the heading lands, the scroll spy and the sticky column are
 * tests/golden/toc.spec.ts's, in Chromium.
 */

/** The window width from which "On this page" is a column instead of a disclosure */
const COLUMN_FROM = 1024;

// Jumps scroll at once, so the tests don't wait on a glide
test.use({ reducedMotion: "reduce" });

test("every entry of 'On this page' jumps to its section", async ({
  page,
  visit,
}) => {
  await page.addInitScript(installProbe);
  await visit(KITCHEN_SINK_PATH);
  // Under the column's width the same sections are a disclosure, "Contents"
  const disclosure = (page.viewportSize()?.width ?? 0) < COLUMN_FROM;
  const toc = page.getByRole("navigation", {
    name: disclosure ? "Contents" : "On this page",
  });
  const entries = toc.getByRole("link");

  if (disclosure) {
    await expect(entries.first()).toBeHidden();
    await toc.getByText("Contents").click();
  }
  await expect(entries).toHaveText([...KITCHEN_SINK_SECTIONS]);

  const history = await page.evaluate(() => window.history.length);
  for (const [index, section] of KITCHEN_SINK_SECTIONS.entries()) {
    const entry = entries.nth(index);
    // Through URL, as the address bar has it: a heading with an accent is percent-encoded
    const hash = new URL((await entry.getAttribute("href")) ?? "", page.url())
      .hash;
    await entry.click();

    // The heading takes focus, the address bar names it, and the entry is marked
    await expect(
      page.getByRole("heading", { level: 2, name: section, exact: true }),
    ).toBeFocused();
    await expect(page).toHaveURL((url) => url.hash === hash);
    await expect(entry).toHaveAttribute("aria-current", "location");
    // The jump replaces the address: no history entry
    expect(await page.evaluate(() => window.history.length)).toBe(history);
  }
  expect((await readProbe(page)).violations, "CSP violations").toEqual([]);
});
