import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { settle } from "./render";

/*
 * Accessibility (WCAG 2.2 AA) of the page that is open, in one appearance. It names no page: the
 * spec that runs it opens the pages.
 */

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function expectAccessible(
  page: Page,
  testInfo: TestInfo,
  colorScheme: "light" | "dark",
): Promise<void> {
  await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
  // The theme script reacts on the next frame; then wait out the colour fade, which axe
  // would otherwise measure half-way (WebKit runs it despite reduced motion)
  await settle(page);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => animation.playState !== "running"),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  if (violations.length > 0) {
    await testInfo.attach(`axe-violations-${colorScheme}.json`, {
      body: JSON.stringify(violations, null, 2),
      contentType: "application/json",
    });
  }
  expect(
    violations.map(
      (v) =>
        `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    ),
    `accessibility violations, ${colorScheme}`,
  ).toEqual([]);
}
