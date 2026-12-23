import { defineConfig } from "@playwright/test";
import { SITE } from "./tests/prod/site";

/** The spec that compares the live sitemap with the build in dist/ */
const PUBLISHED = "published-urls.spec.ts";

/**
 * Tests that use the network, against the live site. Deliberately not part of `pnpm verify`,
 * which tests the build before deploy. Two projects, because they run at different times:
 * - live (`pnpm test:prod`): Cloudflare config, TLS and DNS, after each deploy and daily. Nothing
 *   is built there, so no spec of this project reads dist/.
 * - published (`pnpm test:published`): the live sitemap against dist/, before a deploy (the
 *   pre-push hook, and CI on pull requests and main), while the live site is still the old version.
 */
export default defineConfig({
  testDir: "tests/prod",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Network checks can hit a transient blip; retry in CI only, so local runs show flakiness honestly
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: SITE.origin,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "live", testIgnore: PUBLISHED },
    // A gate on every push, from the dev container (no CI) as from the host's ci container: the
    // same retries on both, so a network blip doesn't throw away the verify that ran before it. A
    // lost address fails every attempt.
    { name: "published", testMatch: PUBLISHED, retries: 2 },
  ],
});
