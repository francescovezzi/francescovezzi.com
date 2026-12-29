import {
  defineMdastPlugin,
  type ContainerDirective,
  type Custom,
  type MdastNode,
} from "satteri";
import { figureParts } from "./figure";
import { syntaxGuard } from "./syntax-guard";

/**
 * `:::note`, `:::pullquote` and `:::figure`, marked up as docs/spec.md §4 gives, for the site and
 * for the feed. The syntax guard runs first (see `postSyntax`), so a note or a pull quote holds
 * exactly one paragraph, and a figure has its image and its alt text.
 */
const contentBlocks = defineMdastPlugin({
  name: "fv-content-blocks",
  containerDirective(node, ctx) {
    if (node.name === "figure") {
      ctx.replaceNode(node, figure(node));
      return;
    }
    const [paragraph] = node.children;
    if (paragraph?.type !== "paragraph") {
      throw new Error("contentBlocks runs after syntaxGuard");
    }
    if (node.name === "pullquote") {
      // The author's own line: a paragraph, as a <blockquote> would cite someone else
      ctx.replaceNode(
        node,
        element("fvPullquote", "p", "fv-pullquote", paragraph.children),
      );
    } else if (node.name === "note") {
      // A tinted <div>, as an <aside> would add a landmark to the page
      ctx.replaceNode(
        node,
        element("fvNote", "div", "fv-note", [
          element("fvNoteLabel", "strong", "fv-note-label", [
            { type: "text", value: "Note" },
          ]),
          paragraph,
        ]),
      );
    } else {
      // Sätteri drops a directive no plugin handles, silently: a block the guard allows (BLOCKS in
      // syntax-guard.ts) needs its markup here too
      throw new Error(`contentBlocks has no markup for :::${node.name}`);
    }
  },
});

/**
 * The mdast plugins that read a post's own syntax, in the order they run: the guard rejects what
 * the blocks can't take. The site and the feed both use them as they are.
 */
export const postSyntax = [syntaxGuard, contentBlocks];

/**
 * A figure: its image, then its caption when it has one. The image is a plain Markdown image, so
 * Astro finds the file and swaps in the processed picture (the site's `img` visitor in
 * site-chrome.ts says how); the feed swaps in its own.
 */
function figure(node: ContainerDirective): Custom {
  const { src, alt, caption } = figureParts(node);
  if (alt === undefined) {
    throw new Error("contentBlocks runs after syntaxGuard");
  }
  const image: MdastNode = { type: "image", url: src, alt, title: null };
  return element("fvFigure", "figure", "fv-figure", [
    image,
    ...(caption
      ? [
          {
            type: "fvFigcaption",
            data: { hName: "figcaption" },
            children: caption.children,
          },
        ]
      : []),
  ]);
}

/** A node that becomes `<tagName class="className">` around its children in the HTML */
function element(
  type: string,
  tagName: string,
  className: string,
  children: NonNullable<Custom["children"]>,
): Custom {
  const data: Record<string, unknown> = {
    hName: tagName,
    hProperties: { className: [className] },
  };
  return { type, data, children };
}
