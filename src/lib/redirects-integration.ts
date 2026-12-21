import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { redirectFileProblems } from "./redirects";

/*
 * Checks the `_redirects` file of the site just built, so a bad rule fails `astro build` like a
 * bad post does (docs/decisions.md, "Published addresses never stop working"): Cloudflare deploys
 * with that command alone. Imported by astro.config.ts, so it uses relative imports.
 */

/** Whether a built site serves something at a path: a page (with or without its trailing slash) or a file */
function serves(dist: string, path: string): boolean {
  const withoutQuery = path.split(/[?#]/)[0] ?? path;
  const file = /\.[a-z0-9]+$/i.test(withoutQuery)
    ? withoutQuery
    : `${withoutQuery.replace(/\/?$/, "/")}index.html`;
  return existsSync(join(dist, file));
}

/** Everything wrong with the `_redirects` file in a built site's folder. A site without one has no problems. */
export function redirectsInDist(dist: string): string[] {
  const file = join(dist, "_redirects");
  if (!existsSync(file)) return [];
  return redirectFileProblems(readFileSync(file, "utf8"), {
    pageExists: (path) => serves(dist, path),
  });
}

export function redirectsCheck(): AstroIntegration {
  return {
    name: "redirects-check",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const problems = redirectsInDist(fileURLToPath(dir));
        if (problems.length === 0) return;
        throw new Error(
          `public/_redirects has ${problems.length === 1 ? "a problem" : `${problems.length} problems`}:\n\n` +
            problems.map((problem) => `  - ${problem}`).join("\n") +
            "\n\nSee docs/testing.md, Rename or delete a published one.",
        );
      },
    },
  };
}
