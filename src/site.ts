const GIVEN_NAME = "Francesco";
const FAMILY_NAME = "Vezzi";

/** Facts about the site and its author, shared by the head, pages, footer, feed and structured data. */
export const SITE = {
  /** The two halves of `name`: the header's wordmark and the cards' set them as one word */
  givenName: GIVEN_NAME,
  familyName: FAMILY_NAME,
  name: `${GIVEN_NAME} ${FAMILY_NAME}`,
  url: "https://francescovezzi.com",
  /** The site's address as a name, which search engines may show beside the site name */
  domain: "francescovezzi.com",
  /** The language of every page and of the feed */
  lang: "en",
  /** The same language as Open Graph names it */
  locale: "en_US",
  jobTitle: "ML & Physical AI Engineer",
  email: "francesco.vezzi@etik.com",
  /** What the site is, as a phrase with no full stop: the feed's description and Writing's build on it */
  tagline:
    "Field notes on reinforcement learning, robotics, and the software that holds them together",
  /**
   * Profiles elsewhere: the footer links and the Person `sameAs`. The link check skips the sites
   * that refuse automated requests (lychee.toml): open a profile there by hand when you change it.
   */
  profiles: [
    { label: "GitHub", url: "https://github.com/francescovezzi" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/francescovezzi/" },
  ],
  /** Where the footer's "Open source :)" goes: the site's repository. */
  repo: "https://github.com/francescovezzi/francescovezzi.com",
  /**
   * Research profiles: the Person `sameAs` only, not the footer, which is how a visitor reaches the
   * author (docs/decisions.md, "Google Scholar and ResearchGate are in `sameAs`, not the footer").
   * About links the paper itself. No link check opens these: lychee skips the JSON-LD, and
   * lychee.toml excludes both sites. Open one by hand when you add or change it.
   */
  researchProfiles: [
    {
      label: "Google Scholar",
      url: "https://scholar.google.com/citations?user=b-0WxYAAAAAJ",
    },
    {
      label: "ResearchGate",
      url: "https://www.researchgate.net/profile/Francesco-Vezzi-2",
    },
  ],
} as const;

/**
 * The `@id`s of the entities the structured data describes. Every page that mentions the author
 * or the site points at the same one, so a search engine sees one Person and one WebSite.
 */
export const ENTITY_IDS = {
  person: `${SITE.url}/#person`,
  website: `${SITE.url}/#website`,
} as const;

/** The addresses of the site's pages, root-relative so the 404 page works at any depth */
export const ROUTES = {
  home: "/",
  writing: "/writing/",
  about: "/about/",
  feed: "/rss.xml",
} as const;

/** The ids the page shell and the post page give their own elements. A heading may not take one. */
export const PAGE_IDS = {
  main: "main",
  tocLabel: "toc-label",
  keepReading: "keep-reading",
  /** The mask that cuts the appearance button's sun into a moon */
  moonCut: "moon-cut",
} as const;

/** The folder of the posts, from the project root (also how the build's messages name it) */
export const POSTS_DIR = "src/content/writing";

/** The list of tags posts may use, from the project root (also how the build's messages name it) */
export const TAGS_FILE = "src/content/tags.json";

/** The size of the social images (src/lib/og), as shared on other sites */
export const SOCIAL_IMAGE = { width: 1200, height: 630 } as const;

/** The most a social image weighs: WhatsApp drops a larger preview */
export const SOCIAL_IMAGE_MAX_BYTES = 300 * 1024;

/** The portrait the Person points at (src/lib/images.ts): 4:5, as the About page shows it */
export const PORTRAIT_IMAGE = { width: 400, height: 500 } as const;

/**
 * The widths the post page serves a cover at (docs/spec.md §8). A source narrower than one is
 * served at its own width, never upscaled.
 */
export const COVER_WIDTHS = [640, 1080, 1600, 2400] as const;

/**
 * The narrowest cover the build accepts, so it is never blurry at full size. It is one of the
 * widths the page serves, which the type holds it to: the two can't drift apart.
 */
export const COVER_MIN_WIDTH: (typeof COVER_WIDTHS)[number] = 1600;

/**
 * The crops of a cover a BlogPosting lists, in the three ratios Google recommends for an article
 * (16:9, 4:3, 1:1). The size of each is its own, so a source is never upscaled: the build refuses
 * a cover too small for them (src/lib/content/rules.ts).
 */
export const COVER_CROPS = [
  { width: 1200, height: 675 },
  { width: 1200, height: 900 },
  { width: 1000, height: 1000 },
] as const;

/**
 * The names of the pages' link-preview cards (src/lib/og). A post's card is named after its
 * slug, so a post can't be called one of these.
 */
export const PAGE_CARD_KEYS = ["home", "writing", "about"] as const;
