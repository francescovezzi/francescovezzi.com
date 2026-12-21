import { ENTITY_IDS, ROUTES, SITE } from "@/site";

/**
 * How much of a page search results show before they cut it with "…": about 600px of title, which
 * is roughly 60 characters, and 155 to 160 of description. The limits on a post's title and
 * excerpt come from these (docs/decisions.md, "A title is at most 42 characters and an excerpt at
 * most 160").
 */
export const SEARCH_RESULT = { title: 60, description: 160 } as const;

/** The `<title>` of a page: its own title, then the site name. */
export function documentTitle(title: string): string {
  return `${title} · ${SITE.name}`;
}

/** The absolute URL of a root-relative path on the site. */
export function absoluteUrl(path: string): string {
  return new URL(path, SITE.url).href;
}

/**
 * The absolute URL of a card's social image (generated at build time, src/lib/og). `version`
 * changes whenever the card does, so platforms that cache previews fetch it again.
 */
export function socialImageUrl(key: string, version: string): string {
  return absoluteUrl(`/assets/og/${key}.png?v=${version}`);
}

/** How a social image is described: the card's title, then the author */
export function socialImageAlt(title: string): string {
  return `${title} — ${SITE.name}`;
}

/**
 * The title as Open Graph shows it: the page's own, without the site name, which `og:site_name`
 * already carries. Home's title has no suffix, so it stays as it is.
 */
export function socialTitle(title: string): string {
  const suffix = documentTitle("");
  return title.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
}

/**
 * The author as a schema.org Person (docs/spec.md §7). The one entity every page points at by its
 * `@id`; `url` is the About page, the page that identifies the author. `image` is the absolute
 * URL of the portrait (src/lib/images.ts).
 */
export function personSchema(image: string) {
  return {
    ...authorReference(),
    jobTitle: SITE.jobTitle,
    image,
    sameAs: [...SITE.profiles, ...SITE.researchProfiles].map(
      (profile) => profile.url,
    ),
  };
}

/** The Person as a pointer, for a page that is not about the author: the name and the About page */
function authorReference() {
  return {
    "@type": "Person",
    "@id": ENTITY_IDS.person,
    name: SITE.name,
    url: absoluteUrl(ROUTES.about),
  };
}

/** The site as a schema.org WebSite: Home only, the source of the site name search engines show */
export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": ENTITY_IDS.website,
    name: SITE.name,
    alternateName: SITE.domain,
    url: absoluteUrl(ROUTES.home),
  };
}

/** The About page as a schema.org ProfilePage about the author */
export function profilePageSchema(image: string) {
  return {
    "@type": "ProfilePage",
    url: absoluteUrl(ROUTES.about),
    mainEntity: personSchema(image),
  };
}

interface BlogPostingInput {
  /** The post's title, without the site name */
  title: string;
  /** The post's excerpt */
  description: string;
  /** The publication day, as isoDateTime writes it */
  published: string;
  /** The day of the last change, or of publication when there has been none: the same format */
  modified: string;
  /** The post's page, root-relative: /writing/<slug>/ */
  path: string;
  /** The absolute URLs of the post's images: the crops of its cover, then its social card */
  images: readonly string[];
  /** The names of the post's tags */
  keywords: readonly string[];
}

/** A post as a schema.org BlogPosting, written by the author (docs/spec.md §7). */
export function blogPostingSchema({
  title,
  description,
  published,
  modified,
  path,
  images,
  keywords,
}: BlogPostingInput) {
  return {
    "@type": "BlogPosting",
    headline: title,
    description,
    datePublished: published,
    dateModified: modified,
    url: absoluteUrl(path),
    image: images,
    keywords,
    author: authorReference(),
  };
}

/**
 * Serialises schema.org data for a JSON-LD <script>. `<` is escaped, so no value can close
 * the script element early.
 */
export function jsonLd(data: Record<string, unknown>): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    ...data,
  }).replaceAll("<", "\\u003c");
}
