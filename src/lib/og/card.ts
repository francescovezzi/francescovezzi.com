import { dateLabel, type Post } from "@/lib/posts";
import type { PAGE_CARD_KEYS } from "@/site";

/*
 * What goes on each link-preview card (docs/spec.md §7): the text, per page and per post. How it
 * looks is template.ts; turning it into a PNG is render.ts.
 */

export interface OgCard {
  /** The file name, without extension: `home`, `writing`, `about` or a post's slug */
  key: string;
  /** The page's h1 as the card says it: at most 42 characters, so a short one when the h1 is longer */
  title: string;
  /** The muted line under the title: a post's publication day. A page's card has none. */
  meta?: string;
}

/**
 * The pages' cards. A title is the page's h1 when it fits the card's 42 characters (About's does);
 * otherwise it is a short one written for the card, in the h1's voice. Home's h1 is far over, so
 * its card is what a visitor reads first, the greeting and the h1's first sentence: Home is the
 * link people share when they share the person. The no-break space keeps "physical AI" together.
 */
export const OG_PAGES = {
  home: { key: "home", title: "Hello, world! I’m Francesco." },
  writing: {
    key: "writing",
    title: "Notes on RL, physical AI, and more.",
  },
  about: { key: "about", title: "Ciao! I’m Francesco." },
} as const satisfies Record<(typeof PAGE_CARD_KEYS)[number], OgCard>;

/** What a card reads from a post */
type CardPost = Pick<Post, "id"> & {
  data: Pick<Post["data"], "title" | "date">;
};

/** A post's card: its title, with the day it was published under it. An update never changes it. */
export function postCard(post: CardPost): OgCard {
  return {
    key: post.id,
    title: post.data.title,
    meta: dateLabel(post.data.date),
  };
}

/** Every card of the site: the pages', then one per post, in the order given */
export const ogCards = (posts: readonly CardPost[]): OgCard[] => [
  ...Object.values<OgCard>(OG_PAGES),
  ...posts.map(postCard),
];
