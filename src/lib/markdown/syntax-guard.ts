import {
  defineMdastPlugin,
  type MdastVisitorContext,
  type Position,
} from "satteri";
import { SITE } from "../../site";
import { isDesignedCodeMeta } from "./code";
import { markdownError } from "./errors";
import { figureProblem } from "./figure";
import { hasHost } from "./links";

const OWN_HOST = new URL(SITE.url).hostname;

/** The blocks posts use besides plain Markdown (docs/spec.md §4) */
const BLOCKS = new Set(["note", "pullquote"]);
const BLOCKS_HINT = "posts use :::note, :::pullquote and :::figure";
const IMAGES =
  'A picture in the text is a :::figure block, not ![](…): :::figure{src="../../assets/posts/<slug>/jump.png" alt="What it shows"}, then its caption and :::';
const FOOTNOTES = "Footnotes aren't designed yet";

function fail(
  ctx: MdastVisitorContext,
  node: { position?: Position | undefined },
  problem: string,
): never {
  throw markdownError(ctx.fileURL, node.position, problem);
}

/** Whether a link goes to this site by its full address, which should be root-relative */
function isOwnSiteLink(url: string): boolean {
  if (!hasHost(url)) return false;
  try {
    return new URL(url, SITE.url).hostname.replace(/^www\./, "") === OWN_HOST;
  } catch {
    return false;
  }
}

/** A link to this site by its full address fails: it would point every deployment at production */
function refuseOwnSiteUrl(
  node: { url: string; position?: Position | undefined },
  ctx: MdastVisitorContext,
) {
  if (isOwnSiteLink(node.url)) {
    fail(
      ctx,
      node,
      `Link to the site's own pages with a root-relative path such as /about/, not ${node.url}`,
    );
  }
}

/**
 * Fails the build on Markdown the design doesn't cover (docs/spec.md §4), rather than shipping it
 * unstyled, or not at all: Sätteri silently drops directives no plugin handles. Each error
 * names the file, line and column. It runs first, for the site and for the feed.
 *
 * A factory, which Sätteri calls once per document, so each document counts its own sections.
 */
export const syntaxGuard = () => {
  /** The `##` sections met so far in this document */
  let sections = 0;

  return defineMdastPlugin({
    name: "fv-syntax-guard",
    options: { position: true },
    heading(node, ctx) {
      if (node.depth === 1) {
        fail(
          ctx,
          node,
          "`#` headings aren't designed: the post's title is its only h1, so sections start at `##`",
        );
      }
      if (node.depth > 3) {
        fail(
          ctx,
          node,
          `\`${"#".repeat(node.depth)}\` headings aren't designed: use \`##\` for sections and \`###\` within them`,
        );
      }
      if (node.depth === 2) sections += 1;
      // A ### before any ## would skip a level in the page's outline
      if (node.depth === 3 && sections === 0) {
        fail(
          ctx,
          node,
          "A `###` sub-section belongs under a `##` section: start with a `##`, so the outline has no gap",
        );
      }
    },
    link: refuseOwnSiteUrl,
    // A reference-style link's address is in its definition: `[a]: <address>`
    definition: refuseOwnSiteUrl,
    list(node, ctx) {
      if (node.ordered) {
        fail(ctx, node, "Ordered lists aren't designed yet: use `- ` items");
      }
      // A blank line between items wraps each one in a <p>, which the design doesn't style
      if (node.spread) {
        fail(
          ctx,
          node,
          "List items sit together: remove the blank lines between them",
        );
      }
    },
    listItem(node, ctx) {
      if (typeof node.checked === "boolean") {
        fail(ctx, node, "Task lists aren't designed");
      }
      // The list styles `.fv-prose > ul > li` as plain text, so nothing else can go inside
      const [first, ...rest] = node.children;
      if (first?.type !== "paragraph" || rest.length > 0) {
        fail(
          ctx,
          node,
          "A list item is one paragraph: nested lists, code and other blocks inside it aren't designed",
        );
      }
    },
    code(node, ctx) {
      if (!node.lang) {
        fail(ctx, node, "Give the code block a language, as in ```py");
      }
      if (!isDesignedCodeMeta(node.meta)) {
        fail(
          ctx,
          node,
          'Code blocks take only a title after the language, as in ```py title="gae.py"',
        );
      }
    },
    containerDirective(node, ctx) {
      const name = `:::${node.name}`;
      if (node.name === "figure") {
        const problem = figureProblem(node, ctx.fileURL);
        if (problem) fail(ctx, node, problem);
        return;
      }
      if (!BLOCKS.has(node.name)) {
        fail(ctx, node, `\`${name}\` isn't designed: ${BLOCKS_HINT}`);
      }
      const [first, ...rest] = node.children;
      const labelled =
        first?.type === "paragraph" && first.data?.directiveLabel === true;
      if (labelled || Object.keys(node.attributes ?? {}).length > 0) {
        fail(ctx, node, `\`${name}\` takes no [label] or {attributes}`);
      }
      if (first?.type !== "paragraph" || rest.length > 0) {
        fail(ctx, node, `\`${name}\` holds exactly one paragraph`);
      }
    },
    leafDirective: (node, ctx) =>
      fail(ctx, node, `\`::${node.name}\` isn't designed: ${BLOCKS_HINT}`),
    textDirective: (node, ctx) =>
      fail(
        ctx,
        node,
        `\`:${node.name}\` reads as a directive, which would vanish from the page. If it's text, escape the colon: \`\\:${node.name}\``,
      ),
    blockquote: (node, ctx) =>
      fail(
        ctx,
        node,
        "Blockquotes aren't designed yet; for your own line, use :::pullquote",
      ),
    table: (node, ctx) => fail(ctx, node, "Tables aren't designed yet"),
    image: (node, ctx) => fail(ctx, node, IMAGES),
    imageReference: (node, ctx) => fail(ctx, node, IMAGES),
    footnoteReference: (node, ctx) => fail(ctx, node, FOOTNOTES),
    footnoteDefinition: (node, ctx) => fail(ctx, node, FOOTNOTES),
    html: (node, ctx) => fail(ctx, node, "Raw HTML isn't allowed in posts"),
    thematicBreak: (node, ctx) =>
      fail(ctx, node, "Horizontal rules aren't designed"),
    delete: (node, ctx) => fail(ctx, node, "Strikethrough isn't designed"),
  });
};
