import { defineConfig } from "@playwright/test";
import { origin, PORTS } from "./tests/shared/ports";
import { browserProjects } from "./tests/shared/projects";

const CI = !!process.env.CI;
// A separate port from `pnpm dev` (4321), so tests never hit the dev server by accident
const BASE_URL = origin(PORTS.e2e);

// Which browsers a spec runs in is decided by its folder (tests/shared/projects.ts): in tests/e2e
// the root is what the markup, the head and the files say, `browsers/` what an engine or a device
// decides (keyboard, clipboard, the OS theme, how a page lays out). It has no `layouts/`: the
// page audits that need a phone window run on the fixture site (tests/golden/layouts).

/**
 * The built site in dist/, served by `wrangler dev` with the real `_headers`:
 * - build: what the build wrote and the server answers, checked without a browser (the scripts
 *   shipped, the sitemap, the headers, the redirects). Each runs once.
 * - the browsers: what a visitor does, in the folders above.
 * Neither pins a post: expectations come from the built site itself. What needs a known post
 * (the post page's behaviour, the lists) is tests/golden's, on the frozen fixtures.
 */
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results/e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  failOnFlakyTests: CI,
  workers: CI ? 1 : "50%", // "50%" of the CPU cores is Playwright's default
  // The stress run (`pnpm test:stress`: five shuffled passes on two cores) takes about 10.6 minutes
  globalTimeout: 20 * 60 * 1000,
  // open: 'never' — the default opens a report server on failure and blocks the terminal
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [{ name: "build", testDir: "tests/build" }, ...browserProjects],
  webServer: {
    command: `pnpm exec wrangler dev --ip 127.0.0.1 --port ${PORTS.e2e}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
