import { defineConfig } from "@playwright/test";
import { origin, PORTS } from "./tests/shared/ports";
import { browserProjects } from "./tests/shared/projects";

const CI = !!process.env.CI;
const BASE_URL = origin(PORTS.golden);

// Which browsers a spec runs in is decided by its folder (tests/shared/projects.ts): in
// tests/golden the root is screenshots, exact values, the lists and the feed, `layouts/` what a
// window's width changes, `browsers/` what an engine or a device decides (copy, jumps, clicks).

/**
 * Golden tests: the site built from the frozen posts in tests/golden/site (`pnpm build:golden`),
 * so exact values can be pinned: screenshots, docs/spec.md §4's table, the feed, and the
 * behaviour of a post page, which needs a post. Live posts never touch it. Part of
 * `pnpm verify`; `pnpm test:golden:update` rewrites the screenshots.
 *
 * Screenshots are Chromium only, in the dev container's image (the same one CI uses), so one
 * renders the same everywhere and needs no platform in its name. The behaviour specs also run in
 * WebKit and on the phone profiles.
 */
export default defineConfig({
  testDir: "tests/golden",
  outputDir: "test-results/golden",
  snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
  // A missing screenshot is written on a laptop and is an error in CI
  updateSnapshots: CI ? "none" : "missing",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  failOnFlakyTests: CI,
  workers: CI ? 1 : "50%",
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report/golden" }],
  ],
  expect: {
    // Pixel-exact. A difference is a change to review, and `pnpm test:golden:update` accepts it.
    toHaveScreenshot: { maxDiffPixels: 0, threshold: 0 },
  },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: browserProjects,
  webServer: {
    command: `pnpm exec wrangler dev -c tests/golden/wrangler.jsonc --ip 127.0.0.1 --port ${PORTS.golden}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
