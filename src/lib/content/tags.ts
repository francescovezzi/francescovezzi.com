/**
 * The tags a post may use (src/content/tags.json): each one's slug, which the frontmatter names,
 * and its label, which search engines and feed readers get. Nothing on a page shows either.
 */
export type TagList = Readonly<Record<string, string>>;

/** The labels of tags, in order. A slug the list doesn't know stays as it is. */
export function tagLabels(tags: readonly string[], list: TagList): string[] {
  return tags.map((tag) => list[tag] ?? tag);
}
