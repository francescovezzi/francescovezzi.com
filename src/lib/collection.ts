import { getCollection, render } from "astro:content";
import { assertPosts } from "@/lib/content/rules";
import { tagLabels } from "@/lib/content/tags";
import { buildDay } from "@/lib/day";
import { titleCharacters } from "@/lib/og/engine";
import { newestFirst, sectionHeadings, type Post } from "@/lib/posts";
import { readTags } from "@/lib/tags";

/*
 * The one way pages get the posts. It checks them against the rules in content/rules.ts, so a
 * build with a bad post fails before any page is rendered, and it leaves out drafts, so no page
 * lists, links or feeds a post that isn't ready.
 */

/** The posts of the built site, once for the whole build */
let published: Promise<Post[]> | undefined;

/**
 * The posts to show, newest first. The build leaves drafts out; `pnpm dev` keeps them and loads
 * the posts afresh on every request, so an edit shows without a restart.
 */
export function getPosts(): Promise<Post[]> {
  if (!import.meta.env.PROD) return loadPosts();
  return (published ??= loadPosts());
}

async function loadPosts(): Promise<Post[]> {
  const posts = await getCollection("writing");
  const sections = await Promise.all(
    posts.map(async (post) => {
      const { headings } = await render(post);
      return sectionHeadings(headings).length;
    }),
  );
  assertPosts(
    posts.map(({ id, data }, index) => ({
      id,
      title: data.title,
      date: data.date,
      updated: data.updated,
      draft: data.draft,
      tags: data.tags,
      cover: data.cover?.src,
      toc: data.toc,
      sections: sections[index] ?? 0,
    })),
    { today: buildDay(), tags: readTags(), titleCharacters: titleCharacters() },
  );
  return newestFirst(
    import.meta.env.PROD ? posts.filter(({ data }) => !data.draft) : posts,
  );
}

/**
 * The names of a post's tags, for what reads them outside the page: structured data, social cards
 * and the feed. The frontmatter holds slugs (src/content/tags.json).
 */
export function postTagLabels(post: Post): string[] {
  return tagLabels(post.data.tags, readTags());
}
