import { join } from "node:path";
import { ROUTES } from "@/site";

/** The fixture site as `pnpm build:golden` builds it */
export const GOLDEN_DIST = join(import.meta.dirname, "../../dist-golden");

/**
 * What the frozen posts in tests/golden/site/content/writing must produce: docs/spec.md §4's table
 * of expected values, and the one copy of it. The golden tests check the rendered pages against it.
 * Live posts change; these don't.
 */
export interface ExpectedPost {
  slug: string;
  title: string;
  /** The date as `<time datetime>` has it */
  date: string;
  dateLabel: string;
  /** The day of the last update as `<time datetime>` has it. A post that has none shows one date. */
  updated?: string;
  updatedLabel?: string;
  /** The `##` sections "On this page" lists. Empty when the post doesn't ask for one (`toc: true`). */
  toc: readonly string[];
  /** The cover's caption. A post without one has no cover. */
  caption?: string;
  /**
   * The figures in the text (`:::figure`, docs/spec.md §4), in order: the alt text and the
   * caption as it reads, which a figure may not have
   */
  figures?: readonly { alt: string; caption?: string }[];
  /** The posts "Keep reading" links to, in order */
  keepReading: readonly string[];
}

/** The page of a fixture post */
export const pathOfPost = (slug: string): string => `${ROUTES.writing}${slug}/`;

/**
 * The newer of the two posts, with neither a cover nor a TOC and a title on one line: the bare post
 * page, the centred layout of a post with no TOC (from 1024px), and a second post for the lists,
 * Keep reading and the feed to put in order
 */
export const PLAIN = "the-cost-of-cleverness";

/**
 * The post that uses every designed block at its edges (docs/testing.md), with a cover, a TOC, an
 * update, and the one a post page's shared behaviours are driven on: what it passes,
 * any other post passes
 */
export const KITCHEN_SINK = "kitchen-sink";
export const KITCHEN_SINK_PATH = pathOfPost(KITCHEN_SINK);

/** The kitchen-sink section whose heading holds code, so its address is built from the code's words */
export const CODE_SECTION = "The gae() function and its code";

/** The kitchen-sink section whose address has an accent, so the browser percent-encodes it */
export const ACCENTED_SECTION = "Perché the notes matter";

/** The sections "On this page" lists for the kitchen-sink post, in order: one accented, one that wraps */
export const KITCHEN_SINK_SECTIONS = [
  "Running text and lists",
  CODE_SECTION,
  ACCENTED_SECTION,
  "A heading long enough to wrap beside its link icon at every phone width",
] as const;

/** The published fixture posts, newest first */
export const POSTS: readonly ExpectedPost[] = [
  {
    slug: PLAIN,
    title: "The cost of cleverness",
    date: "2026-05-18",
    dateLabel: "May 18, 2026",
    toc: [],
    keepReading: [KITCHEN_SINK],
  },
  {
    slug: KITCHEN_SINK,
    title: "An awkward post that uses every block",
    date: "2026-02-14",
    dateLabel: "Feb 14, 2026",
    updated: "2026-06-12",
    updatedLabel: "Jun 12, 2026",
    toc: KITCHEN_SINK_SECTIONS,
    caption:
      "A cover caption long enough to wrap onto a second line on a phone, so its line height and its distance from the text are both on show.",
    figures: [
      {
        alt: "A line chart of reward against training steps: the blue curve climbs steeply and then levels off, while the orange one climbs slowly and stays below it.",
        caption:
          "Figure 1. A caption long enough to wrap onto several lines on a phone, with emphasis, inline code and a link, so its line height and its distance from the picture are both on show.",
      },
      { alt: "A second chart on a taller sheet, in the same two colours." },
    ],
    keepReading: [PLAIN],
  },
];

/**
 * The draft among the fixture posts. It is newer than every published post, so a leak would show on Home, in the feed and in Keep reading.
 */
export const DRAFT = {
  slug: "unpublished-draft",
  title: "A post that is not ready",
  /** A phrase only the draft's file contains, to find it anywhere in the built site */
  marker: "Unpublished-draft-marker",
} as const;
