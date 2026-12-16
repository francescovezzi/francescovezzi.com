import {
  expect,
  type APIRequestContext,
  type Page,
  type Locator,
} from "@playwright/test";
import sharp from "sharp";
import { COVER_CROPS, ENTITY_IDS, ROUTES, SITE, SOCIAL_IMAGE } from "@/site";
import { postSlug } from "./pages";

/*
 * What a page's head says to search engines and social cards (docs/spec.md §7), checked against
 * the page itself: its h1, its lead and its date. It names no page and no post, so the live
 * specs run it on the built site and the golden specs on the frozen posts.
 */

const ORIGIN = SITE.url;

/** The author, as every page that names them does: one Person, found by its `@id` */
export const AUTHOR = {
  "@type": "Person",
  "@id": ENTITY_IDS.person,
  name: SITE.name,
  url: `${ORIGIN}${ROUTES.about}`,
} as const;

/** A date with a time zone, as the head writes it: midnight UTC of the day */
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T00:00:00\+00:00$/;

interface SocialHead {
  title: string;
  /** What the description must be; left out, any text will do, and Open Graph must repeat it */
  description?: string;
  ogType: string;
  /** The card's file in /assets/og, without the extension: a page's name, a post's slug */
  image: string;
  /**
   * What the card says, when it isn't the page's h1: the card takes a short title written for it
   * when the h1 is over 42 characters (Home's and Writing's). Left out, it is the h1.
   */
  cardTitle?: string;
}

const og = (page: Page, property: string): Locator =>
  page.locator(`meta[property="${property}"]`);

/** The head rows every page shares: title, canonical, description, Open Graph, Twitter card */
export async function expectSocialHead(
  page: Page,
  request: APIRequestContext,
  path: string,
  { title, description: expected, ogType, image, cardTitle }: SocialHead,
): Promise<void> {
  const url = `${ORIGIN}${path}`;
  // Open Graph names the page without the site, which og:site_name carries
  const suffix = ` · ${SITE.name}`;
  const shortTitle = title.endsWith(suffix)
    ? title.slice(0, -suffix.length)
    : title;
  // The card says what the page's h1 says, unless the h1 is too long for it, so that is what
  // describes it
  const heading =
    cardTitle ?? (await page.getByRole("heading", { level: 1 }).innerText());
  const alt = `${heading} — ${SITE.name}`;

  await expect.soft(page).toHaveTitle(title);
  await expect
    .soft(page.locator('link[rel="canonical"]'))
    .toHaveAttribute("href", url);

  const description = await page
    .locator('meta[name="description"]')
    .getAttribute("content");
  if (expected === undefined) {
    expect.soft(description, "meta description").toMatch(/\S/);
  } else {
    expect.soft(description, "meta description").toBe(expected);
  }
  await expect
    .soft(page.locator('meta[name="robots"]'), "robots")
    .toHaveAttribute("content", "max-image-preview:large");
  await expect
    .soft(og(page, "og:title"))
    .toHaveAttribute("content", shortTitle);
  await expect
    .soft(og(page, "og:description"))
    .toHaveAttribute("content", description ?? "");
  await expect.soft(og(page, "og:type")).toHaveAttribute("content", ogType);
  await expect.soft(og(page, "og:url")).toHaveAttribute("content", url);
  await expect
    .soft(og(page, "og:site_name"))
    .toHaveAttribute("content", SITE.name);
  await expect
    .soft(og(page, "og:locale"))
    .toHaveAttribute("content", SITE.locale);

  // The card: its address carries a version, so platforms that cache previews fetch a new one
  const imageUrl = (await og(page, "og:image").getAttribute("content")) ?? "";
  expect
    .soft(imageUrl, "og:image")
    .toMatch(
      new RegExp(`^${ORIGIN}/assets/og/${image}\\.png\\?v=[0-9a-f]{8}$`),
    );
  await expect
    .soft(og(page, "og:image:width"))
    .toHaveAttribute("content", String(SOCIAL_IMAGE.width));
  await expect
    .soft(og(page, "og:image:height"))
    .toHaveAttribute("content", String(SOCIAL_IMAGE.height));
  await expect
    .soft(og(page, "og:image:type"))
    .toHaveAttribute("content", "image/png");
  await expect.soft(og(page, "og:image:alt")).toHaveAttribute("content", alt);
  await expect
    .soft(page.locator('meta[name="twitter:card"]'))
    .toHaveAttribute("content", "summary_large_image");
  await expect
    .soft(page.locator('meta[name="twitter:image:alt"]'))
    .toHaveAttribute("content", alt);

  // The card is really served, as the image the platforms accept
  const { pathname, search } = new URL(imageUrl, ORIGIN);
  const response = await request.get(pathname + search);
  expect.soft(response.status(), "og:image status").toBe(200);
  expect
    .soft(response.headers()["content-type"], "og:image type")
    .toBe("image/png");
}

/** An image the structured data points at is served, as a JPEG of the size it was promised */
export async function expectJpeg(
  request: APIRequestContext,
  url: string,
  size: { width: number; height: number },
): Promise<void> {
  expect
    .soft(url.startsWith(`${ORIGIN}/`), `${url} is on this site`)
    .toBe(true);
  const response = await request.get(new URL(url).pathname);
  expect.soft(response.status(), `${url} status`).toBe(200);
  expect
    .soft(response.headers()["content-type"], `${url} type`)
    .toBe("image/jpeg");
  const { width, height } = await sharp(await response.body()).metadata();
  expect.soft({ width, height }, `${url} size`).toEqual(size);
}

/**
 * A post's head must agree with the post itself: the title and the lead are what the page shows,
 * the card is its own, and the structured data repeats the same values and points at the author
 * by the `@id` every page shares.
 */
export async function expectPostHead(
  page: Page,
  request: APIRequestContext,
  path: string,
): Promise<void> {
  const slug = postSlug(path);
  const header = page.getByRole("article").locator("header");
  const heading = await page.getByRole("heading", { level: 1 }).innerText();
  const title = `${heading} · ${SITE.name}`;
  const excerpt = await header.locator("p").first().innerText();
  await expectSocialHead(page, request, path, {
    title,
    description: excerpt,
    ogType: "article",
    image: slug,
  });
  // Every post says when it was published and when it last changed, even if that is the same day
  for (const property of ["article:published_time", "article:modified_time"]) {
    expect
      .soft(await og(page, property).getAttribute("content"), property)
      .toMatch(DATE_TIME);
  }
  // Every post has a tag, and the card and the structured data name the same ones
  const tags = await og(page, "article:tag").evaluateAll((metas) =>
    metas.map((meta) => meta.getAttribute("content") ?? ""),
  );
  expect(tags, "article:tag").not.toHaveLength(0);
  expect(
    tags.every((tag) => /\S/.test(tag)),
    "article:tag names",
  ).toBe(true);

  // BlogPosting data (docs/spec.md §7): the post's own values and the author's `@id`
  const jsonLd = page.locator('script[type="application/ld+json"]');
  await expect(jsonLd, "one JSON-LD block").toHaveCount(1);
  const data = JSON.parse((await jsonLd.textContent()) ?? "null") as {
    image?: string[];
  };
  expect.soft(data).toEqual({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: heading,
    description: excerpt,
    datePublished: expect.stringMatching(DATE_TIME),
    dateModified: expect.stringMatching(DATE_TIME),
    url: `${ORIGIN}${path}`,
    image: expect.any(Array),
    keywords: tags,
    author: AUTHOR,
  });

  // The images: a post with a cover lists its three crops before the card, a post without it the
  // card alone
  const images = data.image ?? [];
  const card = await og(page, "og:image").getAttribute("content");
  expect.soft(images.at(-1), "the last image is the social card").toBe(card);
  const hasCover = (await page.getByRole("figure").count()) > 0;
  expect(images, "images").toHaveLength(hasCover ? 4 : 1);
  for (const [index, size] of COVER_CROPS.entries()) {
    const crop = images[index];
    if (hasCover && crop) await expectJpeg(request, crop, size);
  }
}
