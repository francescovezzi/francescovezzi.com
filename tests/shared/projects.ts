import { devices, type PlaywrightTestConfig } from "@playwright/test";

/*
 * The browsers of the browser suites (playwright.config.ts, playwright.golden.config.ts). Which
 * browsers a spec runs in is decided by its folder, so a new spec needs no edit in either config:
 *   tests/<suite>/*.spec.ts   Chromium only.
 *   tests/<suite>/layouts/    Chromium and Pixel 7: what a window's width changes.
 *   tests/<suite>/browsers/   all four: what an engine or a device decides.
 * docs/testing.md (Which browsers) says what belongs in each.
 */

const LAYOUTS = "**/layouts/**/*.spec.ts";
const BROWSERS = "**/browsers/**/*.spec.ts";

export const browserProjects: NonNullable<PlaywrightTestConfig["projects"]> = [
  { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  {
    name: "mobile-chrome", // Chromium
    use: { ...devices["Pixel 7"] },
    testMatch: [LAYOUTS, BROWSERS],
  },
  {
    name: "webkit",
    use: { ...devices["Desktop Safari"] },
    testMatch: BROWSERS,
  },
  {
    name: "mobile-safari", // WebKit
    use: { ...devices["iPhone 15"] },
    testMatch: BROWSERS,
  },
];
