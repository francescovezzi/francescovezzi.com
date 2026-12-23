import { z } from "astro/zod";
import { day } from "@/lib/day";
import { documentTitle, SEARCH_RESULT } from "@/lib/seo";
import { KEEP_READING_COUNT } from "@/site";

/** What the site name adds to a post's title in the page `<title>` */
const TITLE_SUFFIX = documentTitle("").length;

/**
 * The longest title a post may have: the page `<title>` is the post's title and the site name,
 * and search results cut it at SEARCH_RESULT.title characters (docs/decisions.md, "A title is at
 * most 42 characters and an excerpt at most 160"). The excerpt is the meta description, so its
 * limit is SEARCH_RESULT.description.
 */
export const TITLE_MAX = SEARCH_RESULT.title - TITLE_SUFFIX;

/** Text that is not blank and at most `max` characters; too long, it says by how much and why */
const limited = (name: string, max: number, why: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max, {
      error: (issue) => {
        const length = String(issue.input).length;
        return `The ${name} is ${length} characters, ${length - max} over the limit of ${max}: ${why}. Shorten it`;
      },
    });

/**
 * The frontmatter of a post (docs/spec.md §4). `image` is Astro's schema
 * helper for an image file, passed in so the schema runs in a test without Astro. At this point
 * the image is only a file name: what it looks like (its size) is checked with the other post
 * rules, once Astro has read the file (content/rules.ts).
 *
 * Unknown keys fail the build, so a typo can't silently drop a field. Text is trimmed, so a
 * stray space never reaches a title.
 */
export function postFrontmatter<Image extends z.ZodType>(image: () => Image) {
  return z
    .strictObject({
      title: limited(
        "title",
        TITLE_MAX,
        `search results cut the page title at about ${SEARCH_RESULT.title} characters, and the site name takes ${TITLE_SUFFIX} of them`,
      ),
      date: day,
      /** The day of the last substantive change: shown on the post, and `dateModified` in the head */
      updated: day.optional(),
      /** A draft shows in `pnpm dev` and is left out of the built site */
      draft: z.boolean().default(false),
      /**
       * "On this page": a table of contents in the right track from 1024px, and a disclosure,
       * "Contents", below it. Off, the post has no right track and is centred from 1024px
       */
      toc: z.boolean().default(false),
      /** The slugs of the posts "Keep reading" suggests first, in order */
      related: z
        .array(z.string().trim().min(1))
        .max(
          KEEP_READING_COUNT,
          `"Keep reading" shows ${KEEP_READING_COUNT} posts: name no more than that`,
        )
        .refine(
          (slugs) => new Set(slugs).size === slugs.length,
          "A post is listed twice",
        )
        .default([]),
      /** List rows, the post's lead, its meta description and the feed */
      excerpt: limited(
        "excerpt",
        SEARCH_RESULT.description,
        `it is also the meta description, which search results cut at about ${SEARCH_RESULT.description} characters`,
      ),
      cover: z
        .strictObject({
          src: image(),
          /** Describes the image; "" when the caption says it all, never blank spaces */
          alt: z
            .string()
            .refine(
              (alt) => alt === "" || alt.trim() !== "",
              'alt is "" for a decorative cover, or describes the image: never blank spaces',
            ),
          caption: z.string().trim().min(1).optional(),
        })
        .refine(
          ({ alt, caption }) => alt === "" || alt.trim() !== caption?.trim(),
          {
            message: "alt describes the image: never a copy of the caption",
            path: ["alt"],
          },
        )
        .refine(({ alt, caption }) => alt !== "" || caption !== undefined, {
          message:
            'A cover with alt "" needs a caption: without alt text, the caption is what describes it',
          path: ["caption"],
        })
        .optional(),
    })
    .refine(({ date, updated }) => updated === undefined || updated > date, {
      message:
        "updated has to be later than date: it is the day of a revision, and a post published today has none yet",
      path: ["updated"],
    });
}
