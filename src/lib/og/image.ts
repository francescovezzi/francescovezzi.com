import { createHash } from "node:crypto";
import { socialImageAlt, socialImageUrl } from "@/lib/seo";
import type { OgCard } from "./card";
import { cardEngine } from "./engine";
import { cardTree } from "./template";

/*
 * What a page's head says about its card (docs/spec.md §7): the address and the alt text. It draws
 * nothing, so pages can use it without the cost of a card.
 */

/**
 * Eight hex characters that change when the card's picture does: a hash of the element tree the
 * card is drawn from, so its text, size, colours and layout all count, and of what draws it (the
 * versions of Satori, sharp and the fonts, and the PNG settings: engine.ts). A refactor of the
 * template that draws the same card changes nothing. LinkedIn and WhatsApp keep a preview for
 * days; a new address makes them fetch it again. It hashes what goes in, not the PNG, so a page
 * can write its head without drawing the card.
 */
function ogVersion(card: OgCard): string {
  return createHash("sha256")
    .update(JSON.stringify({ tree: cardTree(card), engine: cardEngine() }))
    .digest("hex")
    .slice(0, 8);
}

/** What `og:image` and `twitter:image` point at, and how the image is described */
export interface OgImage {
  /** Absolute, with the card's version */
  url: string;
  alt: string;
}

export function ogImage(card: OgCard): OgImage {
  return {
    url: socialImageUrl(card.key, ogVersion(card)),
    alt: socialImageAlt(card.title),
  };
}
