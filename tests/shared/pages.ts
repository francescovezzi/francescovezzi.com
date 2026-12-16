import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const DIST = join(import.meta.dirname, "../../dist");

/** A path that must never exist, used to exercise the 404 page. */
export const NOT_FOUND_PATH = "/this-page-does-not-exist";

/** Every <loc> URL in a sitemap or sitemap index. */
export function sitemapLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].flatMap((m) =>
    m[1] ? [m[1]] : [],
  );
}

/** What a sitemap says about each page it lists: the page's `lastmod`, or null when it has none. */
export function sitemapEntries(xml: string): Map<string, string | null> {
  const entries = new Map<string, string | null>();
  for (const entry of xml.split("<url>").slice(1)) {
    const loc = sitemapLocs(entry)[0];
    if (loc) {
      entries.set(loc, /<lastmod>([^<]+)<\/lastmod>/.exec(entry)?.[1] ?? null);
    }
  }
  return entries;
}

/** Every file in dist/, relative to it. Run `pnpm build` first, which `pnpm test:e2e` does. */
export function distFiles(): string[] {
  try {
    return readdirSync(DIST, { encoding: "utf8", recursive: true });
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT"))
      throw error;
    throw new Error(
      'dist/ not found. Run "pnpm build" first ("pnpm test:e2e" does it for you).',
      { cause: error },
    );
  }
}

/** Every page in the built sitemap, so the tests follow the site instead of listing it. */
export function pagePaths(): string[] {
  const paths = distFiles()
    .filter((file) => /^sitemap-\d+\.xml$/.test(file))
    .flatMap((file) => sitemapLocs(readFileSync(join(DIST, file), "utf8")))
    .map((url) => new URL(url).pathname);
  if (paths.length === 0) {
    throw new Error(
      "No pages in dist/sitemap-*.xml. Is @astrojs/sitemap configured with `site`?",
    );
  }
  return paths;
}

/** Every page of the built site with the status it answers with: the sitemap's, and the 404 page through an unknown path */
export function builtPages(): { path: string; status: 200 | 404 }[] {
  return [
    ...pagePaths().map((path) => ({ path, status: 200 as const })),
    { path: NOT_FOUND_PATH, status: 404 as const },
  ];
}

/** The HTML file in dist/ that serves a built page: 404.html for the 404 page, else <path>index.html */
export function pageFile({
  path,
  status,
}: {
  path: string;
  status: number;
}): string {
  return status === 404 ? "404.html" : `${path.slice(1)}index.html`;
}

const POST_PATH = /^\/writing\/([^/]+)\/$/;

/** Whether a page path is a post: /writing/<slug>/ */
export function isPostPath(path: string): boolean {
  return POST_PATH.test(path);
}

/** The slug of a post page: /writing/<slug>/ */
export function postSlug(path: string): string {
  const slug = POST_PATH.exec(path)?.[1];
  if (!slug) throw new Error(`${path} is not a post page`);
  return slug;
}

/** The post pages (/writing/<slug>/) among them. A site with no published post has none. */
export function postPaths(): string[] {
  return pagePaths().filter(isPostPath);
}

/**
 * The built pages that aren't posts: Home, Writing, About and the 404. A post page is one
 * template, which tests/golden shows with the hardest content, so the specs that open every page
 * in a browser loop over these and a published post adds no run to them.
 */
export function sitePages(): { path: string; status: 200 | 404 }[] {
  return builtPages().filter(({ path }) => !isPostPath(path));
}
