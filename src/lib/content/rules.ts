import { isoDate, MS_PER_DAY } from "@/lib/day";
import {
  COVER_CROPS,
  COVER_MIN_WIDTH,
  PAGE_CARD_KEYS,
  POSTS_DIR,
  TAGS_FILE,
} from "@/site";
import type { TagList } from "./tags";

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
  tags: readonly string[];
  /** The size of the cover image, when the post has one */
  cover?: { width: number; height: number } | undefined;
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
  /** The tags posts may use (src/content/tags.json) */
  tags: TagList;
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
  return [
    ...blankLabels(context.tags),
    ...ordered.flatMap((post) => postProblems(post, context)),
    ...duplicateTitles(ordered),
  ];
}

/** What is wrong with one post, on its own or beside the files it names */
function postProblems(
  post: PostFacts,
  { today, tags, titleCharacters }: RuleContext,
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
  problems.push(...unknownTags(post, tags));
  if (post.cover && !coverFits(post.cover)) {
    problems.push(
      `${file(post.id)}: the cover is ${post.cover.width}×${post.cover.height}. Use a landscape image at least ${COVER_MIN_WIDTH}px wide and ${COVER_MIN_HEIGHT}px tall, and 16:9 or wider (the smallest 16:9 is ${COVER_MIN_WIDTH_AT_16_9}×${COVER_MIN_HEIGHT}): the page crops it to 16:9 and 21:9, and search engines get a square crop`,
    );
  }
  problems.push(...emptyToc(post));

  return problems;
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
 * A tag that isn't in the list. Each post names its tags by slug, so every spelling the list
 * doesn't have is refused, "Keep reading" counts only identical tags, and a typo can't start a
 * tag of its own.
 */
function unknownTags(post: PostFacts, list: TagList): string[] {
  return post.tags
    .filter((tag) => !Object.hasOwn(list, tag))
    .map(
      (tag) =>
        `${file(post.id)}: the tag "${tag}" isn't in ${TAGS_FILE}. Use one of ${Object.keys(list).join(", ")}, or add it to ${TAGS_FILE}`,
    );
}

/** A tag with a blank label would put an empty `article:tag` and `<category>` in the output */
function blankLabels(list: TagList): string[] {
  return Object.entries(list)
    .filter(([, label]) => label.trim() === "")
    .map(([slug]) => `${TAGS_FILE}: the label of "${slug}" is blank`);
}

/** A build error listing everything wrong with the posts at once */
export class ContentError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(
      `The posts have ${problems.length === 1 ? "a problem" : `${problems.length} problems`}:\n\n` +
        problems.map((problem) => `  - ${problem}`).join("\n") +
        "\n\nSee .claude/rules/content.md for what posts can use.",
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
