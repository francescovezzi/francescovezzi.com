import type { Page } from "@playwright/test";
import { FEEDBACK_MS } from "@/scripts/clipboard";

/*
 * The copy feedback (docs/spec.md §6) is drawn on the next animation frame and cleared 1.8 s later,
 * and a browser starved of CPU skips frames: asserted against the real clock, a slow WebKit run
 * never painted the message before it was cleared. These tests drive time themselves: the page
 * loads on a fake clock that is then frozen, so only `nextFrame()` and `page.clock.runFor()` move
 * time, never real time.
 */

const START = new Date("2026-01-01T09:00:00Z");

/**
 * Loads the page on a fake clock and freezes it once `load` resolves. The clock comes before the
 * page it fakes, so a test that loads its page through this must not load it first.
 */
export async function loadOnFakeClock(
  page: Page,
  load: () => Promise<unknown>,
): Promise<void> {
  await page.clock.install({ time: START });
  await load();
  await page.clock.pauseAt(new Date(START.getTime() + 60_000));
}

export { FEEDBACK_MS };

/** One step of the fake clock: long enough to pass the next animation frame */
export const FRAME_MS = 100;
/** Counted from the click, the confirmation is still up one frame before it ends... */
const STILL_UP_MS = FEEDBACK_MS - FRAME_MS;
/** ...and gone one frame after */
export const GONE_MS = FEEDBACK_MS + FRAME_MS;

/** Runs the frozen clock past the next frame, where the copy message is set */
export async function nextFrame(page: Page): Promise<void> {
  await page.clock.runFor(FRAME_MS);
}

/**
 * Plays out the confirmation, counted from the click. Call it right after `nextFrame()`, which
 * has run the first frame: `shown` checks at `STILL_UP_MS`, `gone` at `GONE_MS`.
 */
export async function playOutFeedback(
  page: Page,
  checks: { shown: () => Promise<void>; gone: () => Promise<void> },
): Promise<void> {
  await page.clock.runFor(STILL_UP_MS - FRAME_MS);
  await checks.shown();
  await page.clock.runFor(GONE_MS - STILL_UP_MS);
  await checks.gone();
}
