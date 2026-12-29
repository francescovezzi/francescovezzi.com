import { defineHastPlugin, markdownToHtml } from "satteri";
import { postSyntax } from "./blocks";
import { codeBlock } from "./code";
import { features } from "./features";
import { h, text } from "./hast";

/** A post's cover, shown first in its feed item */
export interface FeedCover {
  /** The image URL, root-relative or absolute */
  src: string;
  alt: string;
  caption?: string | undefined;
}

/** A figure's image as the feed carries it: a JPEG, with its size */
export interface FeedFigure {
  /** The image URL, root-relative or absolute */
  src: string;
  width: number;
  height: number;
}

/**
 * A post as the RSS feed carries it (docs/spec.md §7): plain HTML that reads without CSS, with the
 * cover first, every URL absolute, and no class, id or data-*. It renders the Markdown
 * itself, because Astro's rendered HTML carries the site chrome. `figures` has the feed's image
 * of each figure, by the path the Markdown gives it: a figure without one fails the render.
 */
export function renderFeedHtml(
  markdown: string,
  {
    url,
    cover,
    figures = new Map(),
  }: {
    url: URL;
    cover?: FeedCover | undefined;
    figures?: ReadonlyMap<string, FeedFigure> | undefined;
  },
): string {
  return markdownToHtml(markdown, {
    features,
    mdastPlugins: postSyntax,
    hastPlugins: [
      // Before the cover, whose image is not a figure's
      feedFigureImages(figures),
      cover && coverFigure(cover),
      plainCodeBlocks,
      plainAttributes(url),
    ],
  }).html;
}

function coverFigure(cover: FeedCover) {
  return defineHastPlugin({
    name: "fv-feed-cover",
    before(root, ctx) {
      ctx.prependChild(
        root,
        h("figure", {}, [
          h("img", { src: cover.src, alt: cover.alt }),
          ...(cover.caption
            ? [h("figcaption", {}, [text(cover.caption)])]
            : []),
        ]),
      );
    },
  });
}

/** A figure's image is the feed's own JPEG, with the size that keeps a reader from jumping */
function feedFigureImages(figures: ReadonlyMap<string, FeedFigure>) {
  return defineHastPlugin({
    name: "fv-feed-figures",
    element: {
      filter: ["img"],
      visit(img, ctx) {
        const { src } = img.properties;
        const image = typeof src === "string" ? figures.get(src) : undefined;
        if (!image) {
          throw new Error(
            `the feed has no image for the figure ${String(src)}`,
          );
        }
        ctx.setProperty(img, "src", image.src);
        ctx.setProperty(img, "width", image.width);
        ctx.setProperty(img, "height", image.height);
      },
    },
  });
}

/** A code block's title, if it has one, becomes a paragraph before the code */
const plainCodeBlocks = defineHastPlugin({
  name: "fv-feed-code-blocks",
  element: {
    filter: ["pre"],
    visit(pre, ctx) {
      const block = codeBlock(pre, ctx);
      if (!block) return;
      const { title, source } = block;
      ctx.replaceNode(pre, [
        ...(title ? [h("p", {}, [h("code", {}, [text(title)])])] : []),
        h("pre", {}, [h("code", {}, [text(source)])]),
      ]);
    },
  },
});

/** No class, id or data-* on any element, and URLs absolute, relative to the post */
function plainAttributes(base: URL) {
  return defineHastPlugin({
    name: "fv-feed-attributes",
    element: {
      filter: [], // every element
      visit(element, ctx) {
        for (const [name, value] of Object.entries(element.properties)) {
          if (
            name === "className" ||
            name === "id" ||
            /^data[A-Z]/.test(name)
          ) {
            ctx.setProperty(element, name, null);
          } else if (
            (name === "href" || name === "src") &&
            typeof value === "string"
          ) {
            ctx.setProperty(element, name, new URL(value, base).href);
          }
        }
      },
    },
  });
}
