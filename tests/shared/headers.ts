import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
} from "@playwright/test";
import { ROUTES } from "@/site";
import { readHeaderRules, type HeadersRule } from "./headers-file";

/*
 * The headers the site must send, as public/_headers sets them. The tests read them from the
 * file, so they prove the server and Cloudflare's edge deliver it as written: every header once,
 * none comma-joined from two rules. That what is written is safe is tests/content/headers.spec.ts.
 */

/** Headers by lower-case name */
type HeaderSet = Readonly<Record<string, string>>;

const RULES = readHeaderRules();

/** The rule of public/_headers for a path pattern */
function ruleFor(path: string): HeadersRule {
  const rule = RULES.find((candidate) => candidate.path === path);
  if (!rule) throw new Error(`public/_headers has no rule for ${path}`);
  return rule;
}

/** A header a rule of public/_headers sets */
function headerOf(path: string, name: string): string {
  const value = ruleFor(path).set[name];
  if (value === undefined) {
    throw new Error(`the ${path} rule of public/_headers sets no ${name}`);
  }
  return value;
}

/** The headers every response sends: the `/*` rule */
const SECURITY_HEADERS: HeaderSet = ruleFor("/*").set;

/** Cache-Control for fingerprinted files in /_astro/. */
export const IMMUTABLE_CACHE = headerOf("/_astro/*", "cache-control");

/**
 * What the feed's cover images (JPEGs in /_astro/) send instead of the values above: a feed
 * reader on another origin loads them straight into its page, so they must be embeddable.
 * Every other file in /_astro/ keeps the page values.
 */
export const FEED_IMAGE_HEADERS: HeaderSet = ruleFor("/_astro/*.jpg").set;

/** The overrides for a file in /_astro/: the JPEGs are the feed's cover images. */
function assetHeaders(path: string): HeaderSet {
  return path.endsWith(".jpg") ? FEED_IMAGE_HEADERS : {};
}

/**
 * Each security header must appear exactly once with exactly the expected value, or the value in
 * `overrides` (`assetHeaders(path)` for a file in /_astro/).
 * Soft assertions report every wrong header at once instead of stopping at the first.
 */
export function expectSecurityHeaders(
  res: APIResponse,
  overrides: HeaderSet = {},
): void {
  const all = res.headersArray();
  for (const [name, expected] of Object.entries({
    ...SECURITY_HEADERS,
    ...overrides,
  })) {
    const values = all
      .filter((h) => h.name.toLowerCase() === name)
      .map((h) => h.value);
    expect.soft(values, `${name} on ${res.url()}`).toEqual([expected]);
  }
}

/** Every fingerprinted asset (CSS, JS, preloaded fonts) a page references. */
function astroAssets(html: string): string[] {
  const paths = [...html.matchAll(/(?:href|src)="(\/_astro\/[^"]+)"/g)].flatMap(
    (m) => (m[1] ? [m[1]] : []),
  );
  expect(paths, "page references at least one /_astro/ asset").not.toHaveLength(
    0,
  );
  return [...new Set(paths)];
}

/**
 * The fingerprinted assets of Home and About together. About draws the portrait, a JPEG in
 * /_astro/: the one file every build has that the `/_astro/*.jpg` rule (the feed's covers) must
 * serve, however many posts the site has or whether any has a cover. Home alone references none,
 * so a check of its assets never reached that rule.
 */
export async function siteAssets(
  request: APIRequestContext,
): Promise<string[]> {
  const pages = await Promise.all(
    [ROUTES.home, ROUTES.about].map(async (path) =>
      (await request.get(path)).text(),
    ),
  );
  const assets = astroAssets(pages.join("\n"));
  expect(
    assets.some((asset) => asset.endsWith(".jpg")),
    "a JPEG among the assets, so the rule for the feed's covers has a file to serve",
  ).toBe(true);
  return assets;
}

/**
 * Every fingerprinted asset of Home and About is served cached for good, with the security
 * headers, and its JPEG as one another origin may embed.
 */
export async function expectAssetsServed(
  request: APIRequestContext,
): Promise<void> {
  for (const asset of await siteAssets(request)) {
    await test.step(asset, async () => {
      const res = await request.get(asset);
      expect(res.status()).toBe(200);
      expect(res.headers()["cache-control"]).toBe(IMMUTABLE_CACHE);
      expectSecurityHeaders(res, assetHeaders(asset));
      if (asset.endsWith(".jpg")) {
        expect(res.headers()["content-type"]).toBe("image/jpeg");
      }
    });
  }
}
