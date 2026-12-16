import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sitemap from "@astrojs/sitemap";
import type { AstroIntegration } from "astro";
import { ROUTES } from "../site";

/*
 * The sitemap (docs/spec.md §7). A post's entry says when the post last changed, so a crawler knows
 * which pages to fetch again; the other pages have no date, because a date nobody keeps true is
 * ignored by the crawlers that learn it is wrong. The day is the one the post's own page gives as
 * `article:modified_time`, read from the built page: it can't disagree with it, and the
 * configuration doesn't need a second reader for the posts' frontmatter. Imported by
 * astro.config.ts, so it uses relative imports.
 */

/** A post's page: /writing/<slug>/ */
const POST_PAGE = new RegExp(`^${ROUTES.writing}[^/]+/$`);

/**
 * The `content` of a page's `<meta property="article:modified_time">`. It looks at each `<meta>`
 * tag as a whole, so the order of its attributes doesn't matter to the sitemap.
 */
function modifiedTime(html: string): string | undefined {
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/g)) {
    if (/\sproperty="article:modified_time"/.test(tag)) {
      return /\scontent="([^"]+)"/.exec(tag)?.[1];
    }
  }
  return undefined;
}

/** The integrations that write the sitemap: one writes it, the other knows where the site is built and checks it */
export function sitemapWithLastmod(): AstroIntegration[] {
  let dist = "";
  // @astrojs/sitemap catches what `serialize` throws, logs it and writes no sitemap at all, with the
  // build still succeeding. So `serialize` only notes what it can't date, and the last integration
  // fails the build with it.
  const problems: string[] = [];

  return [
    sitemap({
      // Runs after the pages are written, when the sitemap itself is
      serialize(item) {
        const { pathname } = new URL(item.url);
        if (!POST_PAGE.test(pathname)) return item;

        let modified: string | undefined;
        try {
          const html = readFileSync(join(dist, pathname, "index.html"), "utf8");
          modified = modifiedTime(html);
        } catch (error) {
          problems.push(
            `The sitemap can't read the page of ${pathname}: ${String(error)}`,
          );
          return item;
        }
        if (!modified) {
          problems.push(
            `The sitemap can't date ${pathname}: its page has no article:modified_time`,
          );
          return item;
        }
        return { ...item, lastmod: modified };
      },
    }),
    {
      name: "sitemap-check",
      hooks: {
        // Before any page is built, so before `serialize` runs
        "astro:config:done": ({ config }) => {
          dist = fileURLToPath(config.outDir);
        },
        // After the sitemap integration's own hook: integrations run in the order they are listed
        "astro:build:done": () => {
          if (problems.length > 0) throw new Error(problems.join("\n"));
        },
      },
    },
  ];
}
