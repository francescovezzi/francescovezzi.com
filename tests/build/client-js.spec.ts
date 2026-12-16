import { readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { expect, test } from "@playwright/test";
import { builtPages, DIST, distFiles, pageFile } from "../shared/pages";

/*
 * The client JS the build ships (docs/spec.md §8, §12): a few small scripts and no framework
 * runtime. It reads dist/, where "what ships" is decided; the browser specs show that the
 * scripts work. The scripts are counted in bytes, not listed by name: a script the site needs
 * fits the budget, and a framework (tens of kilobytes) or a pile of libraries does not.
 */

/** All the JavaScript in dist/ together, uncompressed. The site ships about 7 KB today. */
const JS_BUDGET_BYTES = 12 * 1024;

/** theme.js is named by the first segment of its fingerprinted file name (`theme.BLv7zUYf.js`) */
const THEME = "theme";

/** What marks a framework runtime or Astro hydration in shipped code */
const FRAMEWORK =
  /astro-island|astro-slot|__vite_ssr|\b(?:react|react-dom|preact|vue|svelte|solid-js)\b/i;

function scriptName(file: string): string {
  return basename(file).split(".")[0] ?? "";
}

const files = distFiles();

test("dist ships no framework runtime, and its JavaScript fits the budget", () => {
  const scripts = files.filter((file) => /\.[cm]?js$/.test(file));
  expect(scripts, "scripts in dist/").not.toHaveLength(0);

  const bytes = scripts.reduce(
    (total, file) => total + statSync(join(DIST, file)).size,
    0,
  );
  expect(
    bytes,
    `bytes of JavaScript in dist/ (${scripts.map(scriptName).join(", ")}); raise JS_BUDGET_BYTES on purpose if the site needs more`,
  ).toBeLessThanOrEqual(JS_BUDGET_BYTES);

  for (const file of scripts) {
    expect
      .soft(readFileSync(join(DIST, file), "utf8"), file)
      .not.toMatch(FRAMEWORK);
  }
});

for (const page of builtPages()) {
  const file = pageFile(page);

  test(`${page.path} loads theme.js first, as a render-blocking script in <head>`, () => {
    const html = readFileSync(join(DIST, file), "utf8");

    // That no script is inline, foreign or missing is tests/e2e/csp.spec.ts's: the policy and the
    // console say so. This is the one script that must come first, so the page never flashes
    // the wrong theme: a classic script in <head>, neither a module nor async nor deferred
    const theme = /<script\b([^>]*\bsrc="([^"]*)"[^>]*)>/.exec(html);
    const [, attributes = "", src = ""] = theme ?? [];

    expect.soft(scriptName(src), "the first script").toBe(THEME);
    expect
      .soft(attributes, "theme.js is neither module, async nor deferred")
      .not.toMatch(/\b(?:type|async|defer)\b/);
    expect
      .soft(theme?.index ?? Infinity, "theme.js is in <head>")
      .toBeLessThan(html.indexOf("</head>"));
  });
}
