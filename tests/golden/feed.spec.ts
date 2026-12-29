import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { readFeed, type Fields } from "../shared/feed";
import { FEED_GOLDEN } from "../shared/fixtures";
import {
  expectSecurityHeaders,
  FEED_IMAGE_HEADERS,
  IMMUTABLE_CACHE,
} from "../shared/headers";
import { POSTS } from "./expected";

/*
 * The feed of the fixture site against rss.golden.xml, the expected output (docs/spec.md §7), field
 * by field. The feed may differ in whitespace and in the hash of a cover's file name. The covers
 * the feed links are served as a reader on another origin needs them: the live site's posts may
 * have no cover, so only the fixtures, which do, can show it.
 */

/**
 * Evens out what may differ: whitespace around and between tags, and the hash in a cover's file
 * name.
 */
function comparable(item: Fields): Fields {
  return {
    ...item,
    content:
      item.content
        ?.trim()
        .replace(/>\s*\n\s*</g, "><")
        .replace(/(\/_astro\/[\w-]+)\.[\w-]+\.jpg/g, "$1.HASH.jpg") ?? null,
  };
}

test("the feed matches rss.golden.xml", async ({ page, request }) => {
  const response = await request.get("/rss.xml");
  expect(response.status(), "/rss.xml").toBe(200);
  const actual = await page.evaluate(readFeed, await response.text());
  const expected = await page.evaluate(
    readFeed,
    readFileSync(FEED_GOLDEN, "utf8"),
  );

  expect(actual.parseError, "XML parse error").toBeNull();
  expect.soft(actual.version).toBe(expected.version);
  expect.soft(actual.channel, "channel").toEqual(expected.channel);
  expect.soft(actual.atomLink, "atom:link").toEqual(expected.atomLink);

  // The fixture site holds exactly the posts of the golden feed, newest first
  expect
    .soft(
      actual.items.map((item) => item.guid),
      "items, newest first",
    )
    .toEqual(expected.items.map((item) => item.guid));

  const actualItems = new Map(actual.items.map((item) => [item.guid, item]));
  for (const item of expected.items) {
    const match = actualItems.get(item.guid);
    expect.soft(match, `item ${item.guid}`).toBeDefined();
    if (match) {
      expect
        .soft(comparable(match), `item ${item.guid}`)
        .toEqual(comparable(item));
    }
  }
});

test("the feed's pictures, covers and figures, load as JPEGs that a reader on another origin may embed", async ({
  page,
  request,
}) => {
  const feed = await page.evaluate(
    readFeed,
    await (await request.get("/rss.xml")).text(),
  );
  const pictures = feed.items.flatMap((item) =>
    Array.from(
      (item.content ?? "").matchAll(/<img [^>]*\bsrc="([^"]+)"/g),
      (match) => match[1] ?? "",
    ),
  );
  const expected = POSTS.reduce(
    (count, { caption, figures = [] }) =>
      count + (caption === undefined ? 0 : 1) + figures.length,
    0,
  );
  expect(
    pictures,
    "a picture in the feed for each cover and each figure",
  ).toHaveLength(expected);

  for (const picture of new Set(pictures)) {
    await test.step(picture, async () => {
      const response = await request.get(new URL(picture).pathname);
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toBe("image/jpeg");
      expect(response.headers()["cache-control"]).toBe(IMMUTABLE_CACHE);
      expectSecurityHeaders(response, FEED_IMAGE_HEADERS);
    });
  }
});

test("a figure with a transparent background is white in the feed, not black", async ({
  page,
  request,
}) => {
  const feed = await page.evaluate(
    readFeed,
    await (await request.get("/rss.xml")).text(),
  );
  // JPEG has no transparency: left alone, the chart's margin would be black and its dark lines lost
  const transparent = POSTS.flatMap(({ figures = [] }) => figures).find(
    ({ caption }) => caption === undefined,
  );
  const content = feed.items.map((item) => item.content ?? "").join("\n");
  const tag = content
    .split(/(?=<img )/)
    .find((html) => transparent && html.includes(transparent.alt));
  const src = /\bsrc="([^"]+)"/.exec(tag ?? "")?.[1];
  expect(src, "the transparent figure in the feed").toBeDefined();

  const { data, info } = await sharp(
    await (await request.get(new URL(src ?? "").pathname)).body(),
  )
    .raw()
    .toBuffer({ resolveWithObject: true });
  const offset = (20 * info.width + 20) * info.channels;
  // JPEG is lossy: white to within a few levels
  for (const channel of data.subarray(offset, offset + 3)) {
    expect(channel).toBeGreaterThanOrEqual(250);
  }
});
