import type { MarkdownHeading } from "astro";
import type { CollectionEntry } from "astro:content";
import { ROUTES } from "@/site";

/*
 * What the site derives from posts (docs/spec.md §4). Pure functions: pages load the posts
 * with getPosts(), newest first, and pass them in.
 */

export type Post = CollectionEntry<"writing">;

/** A section "On this page" links to */
export interface TocEntry {
  slug: string;
  text: string;
}

const DATE_LABEL = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** Posts newest first; posts from the same day by slug, so the order never depends on input order */
export function newestFirst(posts: readonly Post[]): Post[] {
  return posts.toSorted(
    (a, b) =>
      b.data.date.getTime() - a.data.date.getTime() || (a.id < b.id ? -1 : 1),
  );
}

/** The post's page: /writing/<slug>/ */
export function postPath(post: Pick<Post, "id">): string {
  return `${ROUTES.writing}${post.id}/`;
}

/** A date as the site shows it, whatever the build machine's time zone: Jun 4, 2026 */
export function dateLabel(date: Date): string {
  return DATE_LABEL.format(date);
}

/** The day a post last changed: its update, or its publication when it was never updated */
export function lastChanged({ data }: Pick<Post, "data">): Date {
  return data.updated ?? data.date;
}

/** The post's Markdown source, which the feed renders */
export function postBody(post: Pick<Post, "id" | "body">): string {
  if (post.body === undefined) {
    throw new Error(`${post.id} has no Markdown body`);
  }
  return post.body;
}

/**
 * "Keep reading": the two other posts that share the most tags with `post`, ties going to the
 * newer post.
 */
export function relatedPosts(post: Post, posts: readonly Post[]): Post[] {
  const tags = new Set(post.data.tags);
  return (
    posts
      .filter((other) => other.id !== post.id)
      .map((other) => ({
        other,
        shared: other.data.tags.filter((tag) => tags.has(tag)).length,
      }))
      // A stable sort, so posts sharing as many tags stay newest first
      .sort((a, b) => b.shared - a.shared)
      .slice(0, 2)
      .map(({ other }) => other)
  );
}

/**
 * The `##` sections of a post, in document order: what "On this page" lists, and what the rule
 * against an empty one counts (content/rules.ts), so the two can't disagree. Sub-sections are left
 * out.
 */
export function sectionHeadings(
  headings: readonly MarkdownHeading[],
): MarkdownHeading[] {
  return headings.filter(({ depth }) => depth === 2);
}

/**
 * The entries of "On this page" (docs/spec.md §6): the post's `##` sections when its frontmatter
 * says `toc: true`, and none when it doesn't. (A post that asks for a table of contents with no
 * section to list is refused with the other post problems, in content/rules.ts.)
 */
export function tocEntries(
  post: { data: { toc: boolean } },
  headings: readonly MarkdownHeading[],
): TocEntry[] {
  if (!post.data.toc) return [];
  return sectionHeadings(headings).map(({ slug, text }) => ({ slug, text }));
}
