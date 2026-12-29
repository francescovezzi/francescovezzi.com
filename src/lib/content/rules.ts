import { isoDate, MS_PER_DAY } from "@/lib/day";
import {
  COVER_CROPS,
  COVER_MIN_WIDTH,
  FIGURE_MIN_WIDTH,
  PAGE_CARD_KEYS,
  POSTS_DIR,
} from "@/site";

/*
 * The rules a post has to follow beside its own frontmatter: the ones that compare it with the
 * other posts, or with the files around it. They run in every build (see collection.ts), so a
 * post that breaks one never reaches the site. Pure functions: the build passes in what it reads
 * from disk.
 */

/** A BlogPosting lists crops of the cover (COVER_CROPS), and a crop is never an upscale: a source needs the tallest one's height */
const COVER_MIN_HEIGHT = Math.max(...COVER_CROPS.map((crop) => crop.height));

/** The page crops a cover to 16:9 on phones and 21:9 on wide screens: a source needs to be this wide to fit */
const COVER_RATIO = { width: 16, height: 9 } as const;

/** The smallest 16:9 cover: as wide as the 16:9 of the minimum height, which is wider than the minimum width */
const COVER_MIN_WIDTH_AT_16_9 = Math.ceil(
  (COVER_MIN_HEIGHT * COVER_RATIO.width) / COVER_RATIO.height,
);

/** What the rules read from a post */
export interface PostFacts {
  /** The slug: the file name without `.md` */
  id: string;
  title: string;
  date: Date;
  updated?: Date | undefined;
  draft: boolean;
  /** The slugs `related` names */
  related: readonly string[];
  /** The size of the cover image, when the post has one */
  cover?: { width: number; height: number } | undefined;
  /**
   * The width of each image the post's figures name, by the path the Markdown gives it: none for
   * a path that is no figure image (src/lib/figure-images.ts)
   */
  figures?: readonly { src: string; width: number | undefined }[] | undefined;
  /** Whether the post asks for "On this page" (`toc: true`) */
  toc: boolean;
  /** How many `##` sections the body has: the entries "On this page" would list */
  sections: number;
}

/** A run of code points, both ends included */
export type CharacterRange = readonly [from: number, to: number];

export interface RuleContext {
  /** The day the site is built, as a date at midnight UTC */
  today: Date;
  /** The characters the link-preview card's font can draw in a title (src/lib/og/engine.ts) */
  titleCharacters: readonly CharacterRange[];
}

const file = (id: string) => `${POSTS_DIR}/${id}.md`;

/**
 * A post's slug: lowercase words joined by single hyphens. It is the file name, the URL
 * (/writing/<slug>/) and the feed's guid, so it is plain on purpose and never changes once the
 * post is published.
 */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isSlug = (value: string) => SLUG_PATTERN.test(value);

/** Every problem in a collection of posts, in the order of the files. Empty when there are none. */
export function checkPosts(
  posts: readonly PostFacts[],
  context: RuleContext,
): string[] {
  const ordered = posts.toSorted((a, b) => (a.id < b.id ? -1 : 1));
  const byId = new Map(ordered.map((post) => [post.id, post]));
  return [
    ...ordered.flatMap((post) => postProblems(post, byId, context)),
    ...duplicateTitles(ordered),
  ];
}

/** What is wrong with one post, on its own or beside the files it names */
function postProblems(
  post: PostFacts,
  byId: ReadonlyMap<string, PostFacts>,
  { today, titleCharacters }: RuleContext,
): string[] {
  const problems: string[] = [];

  if (!isSlug(post.id)) {
    problems.push(
      `${file(post.id)}: the file name is the post's URL and feed id, so it uses lowercase letters, digits and single hyphens, like my-first-post.md`,
    );
  }
  if ((PAGE_CARD_KEYS as readonly string[]).includes(post.id)) {
    problems.push(
      `${file(post.id)}: the file name is also the name of the post's link-preview card, and ${PAGE_CARD_KEYS.join(", ")} are the pages' cards. Call the post something else`,
    );
  }
  problems.push(...undrawableTitle(post, titleCharacters));
  problems.push(...futureDates(post, today));
  problems.push(...badRelated(post, byId));
  if (post.cover && !coverFits(post.cover)) {
    problems.push(
      `${file(post.id)}: the cover is ${post.cover.width}×${post.cover.height}. Use a landscape image at least ${COVER_MIN_WIDTH}px wide and ${COVER_MIN_HEIGHT}px tall, and 16:9 or wider (the smallest 16:9 is ${COVER_MIN_WIDTH_AT_16_9}×${COVER_MIN_HEIGHT}): the page crops it to 16:9 and 21:9, and search engines get a square crop`,
    );
  }
  problems.push(...figureProblems(post));
  problems.push(...emptyToc(post));

  return problems;
}

/**
 * A figure's image is a JPEG, PNG, WebP or AVIF file of the figures folder. It fills the column,
 * which is `FIGURE_MIN_WIDTH` px wide: a source under that would be stretched. One at twice that
 * is sharp on a high-density screen too, but a narrower one is only a little soft there.
 */
function figureProblems(post: PostFacts): string[] {
  return (post.figures ?? []).flatMap(({ src, width }) => {
    if (width === undefined) {
      return [
        `${file(post.id)}: the figure ${src} is not an image the build takes: a figure's image is a JPEG, PNG, WebP or AVIF file in src/assets/posts/<slug>/, and the file has to be there (a GIF or an SVG isn't designed)`,
      ];
    }
    if (width < FIGURE_MIN_WIDTH) {
      return [
        `${file(post.id)}: the figure ${src} is ${width}px wide. Use one at least ${FIGURE_MIN_WIDTH}px wide, the column's width: a narrower one would be stretched (${FIGURE_MIN_WIDTH * 2}px is sharp on a high-density screen too)`,
      ];
    }
    return [];
  });
}

/** "On this page" lists the `##` sections: a table of contents with nothing in it is a mistake, not an empty box */
function emptyToc(post: PostFacts): string[] {
  if (!post.toc || post.sections > 0) return [];
  return [
    `${file(post.id)}: toc: true, but the post has no ## section for "On this page" to list. Add a section, or remove toc`,
  ];
}

/**
 * The title is also the headline of the post's link-preview card, which the build draws with Lora:
 * a character the font lacks (an arrow, a Greek letter, an emoji) would fail the build in the
 * card's endpoint, with no mention of the post. Drafts count too, so `pnpm dev` says so at once.
 */
function undrawableTitle(
  post: PostFacts,
  drawable: readonly CharacterRange[],
): string[] {
  const missing = new Set(
    [...post.title].filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return !drawable.some(([from, to]) => code >= from && code <= to);
    }),
  );
  if (missing.size === 0) return [];

  const named = [...missing].map((char) => {
    const hex = (char.codePointAt(0) ?? 0).toString(16).toUpperCase();
    return `"${char}" (U+${hex.padStart(4, "0")})`;
  });
  return [
    `${file(post.id)}: the title has ${named.join(", ")}, which the link-preview card can't draw: its font, Lora, has Latin letters only. Write it another way`,
  ];
}

/** A published post's dates may not be ahead of the build; a draft is held back, so its dates may be anything */
function futureDates(post: PostFacts, today: Date): string[] {
  if (post.draft) return [];

  // A day ahead is allowed, for an author east of UTC writing the date of their own day
  const latest = today.getTime() + MS_PER_DAY;
  const problems: string[] = [];

  if (post.date.getTime() > latest) {
    problems.push(
      `${file(post.id)}: the date ${isoDate(post.date)} is in the future. The post would go live on the next build with that date: write the real date, or set draft: true until it is ready`,
    );
  }
  if (post.updated && post.updated.getTime() > latest) {
    problems.push(
      `${file(post.id)}: updated ${isoDate(post.updated)} is in the future`,
    );
  }
  return problems;
}

function coverFits({ width, height }: { width: number; height: number }) {
  return (
    width >= COVER_MIN_WIDTH &&
    height >= COVER_MIN_HEIGHT &&
    width * COVER_RATIO.height >= height * COVER_RATIO.width
  );
}

/** Posts that share a title, which search results, the feed and browser tabs can't tell apart */
function duplicateTitles(posts: readonly PostFacts[]): string[] {
  const byTitle = Map.groupBy(posts, (post) =>
    post.title.toLowerCase().replace(/\s+/g, " "),
  );
  return [...byTitle.values()]
    .filter((group) => group.length > 1)
    .map(
      (group) =>
        `${group.map((post) => file(post.id)).join(" and ")}: both are titled "${group[0]?.title}". Give each post its own title`,
    );
}

/**
 * A `related` entry "Keep reading" couldn't link: the post itself, a slug no post has, or, from a
 * published post, a draft, which the built site leaves out.
 */
function badRelated(
  post: PostFacts,
  byId: ReadonlyMap<string, PostFacts>,
): string[] {
  return post.related.flatMap((slug) => {
    const target = byId.get(slug);
    const problem =
      slug === post.id
        ? "which is this post"
        : !target
          ? `but there is no ${file(slug)}`
          : target.draft && !post.draft
            ? "which is a draft, left out of the built site"
            : undefined;
    return problem
      ? [`${file(post.id)}: related names "${slug}", ${problem}`]
      : [];
  });
}

/** A build error listing everything wrong with the posts at once */
export class ContentError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(
      `The posts have ${problems.length === 1 ? "a problem" : `${problems.length} problems`}:\n\n` +
        problems.map((problem) => `  - ${problem}`).join("\n") +
        "\n\nSee docs/spec.md §4 for what posts can use.",
    );
    this.name = "ContentError";
  }
}

/** Throws a ContentError when the posts break a rule */
export function assertPosts(
  posts: readonly PostFacts[],
  context: RuleContext,
): void {
  const problems = checkPosts(posts, context);
  if (problems.length > 0) throw new ContentError(problems);
}
