import { expect, test } from "@playwright/test";
import { ENTITY_IDS, PORTRAIT_IMAGE, ROUTES, SITE } from "@/site";
import { AUTHOR, expectJpeg, expectSocialHead } from "../shared/head";
import { NOT_FOUND_PATH } from "../shared/pages";

/*
 * What each page tells search engines and social cards (docs/spec.md §7): title, canonical, Open
 * Graph, Twitter card and JSON-LD. One row per fixed page; the post pages are checked against
 * their own content on the frozen posts (tests/golden/head.spec.ts, with tests/shared/head.ts),
 * and the 404 page has none of it.
 */

const ORIGIN = SITE.url;

/** The author, described in full: Home's graph and About's profile */
const PERSON = {
  ...AUTHOR,
  jobTitle: SITE.jobTitle,
  image: expect.stringMatching(/^https:\/\/francescovezzi\.com\/.+\.jpg$/),
  sameAs: [...SITE.profiles, ...SITE.sameAsOnlyProfiles].map(({ url }) => url),
};

/** The structured data a page carries: Home the site and its author, About a profile of the author */
const SCHEMAS = {
  home: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": ENTITY_IDS.website,
        name: SITE.name,
        alternateName: SITE.domain,
        url: `${ORIGIN}${ROUTES.home}`,
      },
      PERSON,
    ],
  },
  about: {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${ORIGIN}${ROUTES.about}`,
    mainEntity: PERSON,
  },
} as const;

const PAGES = [
  {
    path: "/",
    title: "Francesco Vezzi · ML & Physical AI Engineer",
    ogType: "website",
    image: "home",
    // Home's h1 is far over the card's 42 characters: the card is the greeting and the h1's first sentence
    cardTitle: "Hello, world! I’m Francesco.",
    schema: "home",
  },
  {
    path: "/writing/",
    title: "Writing · Francesco Vezzi",
    ogType: "website",
    image: "writing",
    // The no-break space keeps "physical AI" together on the card
    cardTitle: "Notes on RL, physical\u00a0AI, and more.",
    schema: undefined,
  },
  {
    path: "/about/",
    title: "About · Francesco Vezzi",
    ogType: "profile",
    image: "about",
    schema: "about",
  },
] as const;

for (const { path, title, ogType, image, schema, ...card } of PAGES) {
  test(`the head of ${path} describes the page`, async ({ page, request }) => {
    await page.goto(path);
    await expectSocialHead(page, request, path, {
      title,
      ogType,
      image,
      ...card,
    });

    const jsonLd = page.locator('script[type="application/ld+json"]');
    if (schema) {
      await expect(jsonLd, "one JSON-LD block").toHaveCount(1);
      const text = (await jsonLd.textContent()) ?? "null";
      expect.soft(JSON.parse(text)).toEqual(SCHEMAS[schema]);

      // The portrait the Person points at (the only image in the data) is a JPEG that is served
      const portrait = /"image":"([^"]+)"/.exec(text)?.[1];
      expect(portrait, "the Person's portrait").toBeDefined();
      await expectJpeg(request, portrait ?? "", PORTRAIT_IMAGE);
    } else {
      await expect.soft(jsonLd).toHaveCount(0);
    }
  });
}

// The 404 page stays out of search results and social cards: noindex, nothing to share, and no
// description (docs/spec.md §7)
test("the head of the 404 page keeps it out of search and social cards", async ({
  page,
}) => {
  await page.goto(NOT_FOUND_PATH);
  await expect.soft(page).toHaveTitle("Page not found · Francesco Vezzi");
  await expect
    .soft(page.locator('meta[name="robots"]'))
    .toHaveAttribute("content", "noindex");
  for (const selector of [
    'meta[name="description"]',
    'link[rel="canonical"]',
    'meta[property^="og:"]',
    'meta[name="twitter:card"]',
    'script[type="application/ld+json"]',
  ]) {
    await expect.soft(page.locator(selector), selector).toHaveCount(0);
  }
});
