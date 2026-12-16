import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { getImage } from "astro:assets";
import { getPosts, postTagLabels } from "@/lib/collection";
import { renderFeedHtml, type FeedCover } from "@/lib/markdown/feed";
import { lastChanged, postBody, postPath, type Post } from "@/lib/posts";
import { absoluteUrl } from "@/lib/seo";
import { ROUTES, SITE } from "@/site";

/** The width of a cover in the feed */
const FEED_COVER_WIDTH = 1200;

/** The RSS feed (docs/spec.md §7): every post in full, newest first. */
export const GET: APIRoute = async () => {
  const posts = await getPosts();
  // The newest change of any post, an update included: the feed's content changed then, though no
  // item's pubDate did (readers would announce the post again)
  const changed = posts.map((post) => lastChanged(post).getTime());
  const lastChange =
    changed.length > 0 ? new Date(Math.max(...changed)) : undefined;

  return rss({
    title: SITE.name,
    description: `${SITE.tagline}.`,
    site: SITE.url,
    xmlns: { atom: "http://www.w3.org/2005/Atom" },
    customData: [
      `<language>${SITE.lang}</language>`,
      // So the feed's date changes only when a post does
      lastChange
        ? `<lastBuildDate>${lastChange.toUTCString()}</lastBuildDate>`
        : "",
      `<atom:link href="${absoluteUrl(ROUTES.feed)}" rel="self" type="application/rss+xml"/>`,
    ].join(""),
    items: await Promise.all(
      posts.map(async (post) => {
        const path = postPath(post);
        return {
          title: post.data.title,
          link: path,
          pubDate: post.data.date,
          description: post.data.excerpt,
          categories: postTagLabels(post),
          content: renderFeedHtml(postBody(post), {
            url: new URL(path, SITE.url),
            cover: await feedCover(post),
          }),
        };
      }),
    ),
  });
};

/** The cover as a JPEG, which every feed reader can show (docs/spec.md §7) */
async function feedCover(post: Post): Promise<FeedCover | undefined> {
  const { cover } = post.data;
  if (!cover) return undefined;
  const image = await getImage({
    src: cover.src,
    width: FEED_COVER_WIDTH,
    format: "jpg",
  });
  return { src: image.src, alt: cover.alt, caption: cover.caption };
}
