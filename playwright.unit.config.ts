import { defineConfig } from "@playwright/test";

/**
 * Node-only tests, run without a browser or server. Playwright resolves the `@/` imports from
 * tsconfig.json. Part of `pnpm verify`, before the slower e2e tests.
 *
 * - unit: the many cases of a rule that a page or an error message shows: what the build refuses
 *   (frontmatter, post rules, Markdown, redirects) and the rules behind what pages show (order,
 *   labels), in src/lib/, on the frozen posts in tests/golden/site and on made-up data. Live
 *   posts never matter here.
 * - content: public/_headers, for the invariants only the file can show.
 */
export default defineConfig({
  outputDir: "test-results/unit",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  projects: [
    { name: "unit", testDir: "tests/unit" },
    { name: "content", testDir: "tests/content" },
  ],
});
