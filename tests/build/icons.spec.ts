import { expect, test, type APIRequestContext } from "@playwright/test";

/*
 * The icons and the manifest (docs/spec.md §7): what a browser tab, a home screen and a crawler
 * that asks for /favicon.ico blindly show of the site. Plain requests, so each runs once. That every
 * icon and the manifest the head names exist is `pnpm links`'.
 */

/** A `<link>` of a page's head: what it relates to, where it points and the size it declares */
interface LinkTag {
  rels: string[];
  href: string;
  sizes: string | undefined;
}

/** The `<link>`s of a page's head that point somewhere */
function linkTags(html: string): LinkTag[] {
  return [...html.matchAll(/<link\s[^>]*>/g)].flatMap(([tag]) => {
    const href = /\shref="([^"]*)"/.exec(tag)?.[1];
    if (!href) return [];
    return [
      {
        rels: (/\srel="([^"]*)"/.exec(tag)?.[1] ?? "").split(/\s+/),
        href,
        sizes: /\ssizes="([^"]*)"/.exec(tag)?.[1],
      },
    ];
  });
}

/** The `href`s of the links whose `rel` is one of these */
function hrefsOf(links: readonly LinkTag[], rels: readonly string[]): string[] {
  return links
    .filter((link) => link.rels.some((word) => rels.includes(word)))
    .map((link) => link.href);
}

/** The home page's links, fetched once for every test of the file */
let home: Promise<LinkTag[]> | undefined;
function homeLinks(request: APIRequestContext): Promise<LinkTag[]> {
  home ??= (async () =>
    linkTags(await (await request.get("/")).text()))().catch(
    (error: unknown) => {
      home = undefined;
      throw error;
    },
  );
  return home;
}

test("search results can show the favicon: an icon whose side is a multiple of 48px, in the head and in /favicon.ico", async ({
  request,
}) => {
  // Each <link rel="icon"> says its size; the file must be that size, or the tab icon is blurred
  const declared = (await homeLinks(request)).flatMap(
    ({ rels, href, sizes }) => {
      const side = /^(\d+)x\1$/.exec(sizes ?? "")?.[1];
      return rels.includes("icon") && side
        ? [{ href, side: Number(side) }]
        : [];
    },
  );
  expect(
    declared.some(({ side }) => side % 48 === 0),
    "an icon in the head whose side is a multiple of 48px (Google Search's favicon rule)",
  ).toBe(true);

  for (const { href, side } of declared) {
    const bytes = await (await request.get(href)).body();
    // A PNG's width and height are the two 32-bit numbers after its "IHDR" tag
    expect
      .soft(
        [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
        `${href} is as large as the head says`,
      )
      .toEqual([side, side]);
  }

  // A crawler that asks for /favicon.ico without reading the head: an ICO lists its images as
  // 16-byte entries after a 6-byte header, each starting with its width and height in pixels
  const favicon = await request.get("/favicon.ico");
  expect(favicon.status(), "/favicon.ico status").toBe(200);
  const ico = await favicon.body();
  const count = ico.readUInt16LE(4);
  // (a 0 stands for 256)
  const sides = Array.from({ length: count }, (_, i) => ico[6 + 16 * i] || 256);
  expect(
    sides.some((side) => side % 48 === 0),
    "an image in /favicon.ico whose side is a multiple of 48px",
  ).toBe(true);
});

test("the manifest's addresses work from any page, and its icons are served", async ({
  request,
}) => {
  const [href] = hrefsOf(await homeLinks(request), ["manifest"]);
  expect(href, "the manifest the head names").toBeDefined();

  const manifest = (await (await request.get(href ?? "")).json()) as {
    start_url: string;
    icons: { src: string }[];
  };
  // The manifest is resolved against its own address, but a relative one breaks the day it moves
  expect(manifest.start_url).toBe("/");
  expect(manifest.icons.length).toBeGreaterThan(0);
  for (const { src } of manifest.icons) {
    expect.soft(src.startsWith("/"), `${src} is root-relative`).toBe(true);
    const response = await request.get(src);
    expect.soft(response.status(), src).toBe(200);
    expect.soft(response.headers()["content-type"], src).toBe("image/png");
  }
});
