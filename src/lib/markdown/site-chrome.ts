import { defineHastPlugin, type HastVisitorContext } from "satteri";
import { codeBlock } from "./code";
import { markdownError } from "./errors";
import { h, text, type Element } from "./hast";
import {
  FIGURE_FORMAT,
  FIGURE_SIZES,
  FIGURE_WIDTHS,
  PAGE_IDS,
} from "../../site";
import { icon } from "./icons";
import { hasHost } from "./links";

/** Ids the page shell and the post page give their own elements (docs/spec.md §4) */
const RESERVED_IDS: ReadonlySet<string> = new Set(Object.values(PAGE_IDS));

/** The section headings a post may have: the guard refuses `#` and anything below `###` */
const SECTION_HEADINGS = ["h2", "h3"];

/**
 * The site's markup around the post body (docs/spec.md §4): a copy-link button
 * on each section heading, a bar with a Copy button on each code block, the class that draws the
 * author's links, how a figure's image is delivered, and list semantics that survive `list-style: none`. The data-copy-* attributes
 * are the post script's hooks. Site only: the feed stays plain. It runs after satteriHeadingIdsPlugin(), which gives the
 * headings their ids.
 */
export const siteChrome = defineHastPlugin({
  name: "fv-site-chrome",
  options: { position: true },
  element: [
    { filter: SECTION_HEADINGS, visit: linkSectionHeading },
    { filter: ["pre"], visit: frameCodeBlock },
    {
      // The author's links only: Sätteri doesn't visit what a visitor adds, like a heading's link
      filter: ["a"],
      visit: styleAuthorLink,
    },
    // A figure's image is the only image a post has (the guard refuses the rest)
    { filter: ["img"], visit: deliverFigureImage },
    {
      // list-style: none makes Safari drop a list's semantics; the role restores them
      filter: ["ul"],
      visit(list, ctx) {
        ctx.setProperty(list, "role", "list");
      },
    },
  ],
});

/**
 * How a figure's image reaches the reader (docs/spec.md §8). Astro reads these properties off the
 * `img` and hands them to its image service, which makes the files and the `srcset`: several
 * widths of one WebP, the width and height of the source so the page reserves the space, and the
 * browser's own lazy loading, so a figure far down the page costs nothing until the reader nears it.
 */
function deliverFigureImage(img: Element, ctx: HastVisitorContext) {
  ctx.setProperty(img, "widths", [...FIGURE_WIDTHS]);
  ctx.setProperty(img, "sizes", FIGURE_SIZES);
  ctx.setProperty(img, "format", FIGURE_FORMAT);
  ctx.setProperty(img, "loading", "lazy");
  ctx.setProperty(img, "decoding", "async");
}

/**
 * The class that draws an author's link. A link to another site (an address that names a host)
 * also opens in a new tab and says so, as `ExternalLink` does (docs/spec.md §5).
 */
function styleAuthorLink(link: Element, ctx: HastVisitorContext) {
  ctx.setProperty(link, "className", ["fv-link"]);
  const { href } = link.properties;
  if (typeof href !== "string" || !hasHost(href)) return;

  if (insideHeading(link, ctx)) {
    throw markdownError(
      ctx.fileURL,
      link.position,
      `a link to another site in a heading isn't designed: the heading's text is also its "On this page" entry. Put the link in the paragraph below`,
    );
  }
  ctx.setProperty(link, "target", "_blank");
  ctx.setProperty(link, "rel", ["noopener", "noreferrer"]);
  ctx.appendChild(
    link,
    h("span", { className: ["fv-sr-only"] }, [text(" (opens in new tab)")]),
  );
}

/** Whether a section heading holds the node, however deep (`## A **[link](…)**`) */
function insideHeading(node: Element, ctx: HastVisitorContext): boolean {
  for (let up = ctx.parent(node); up?.type === "element"; up = ctx.parent(up)) {
    if (SECTION_HEADINGS.includes(up.tagName)) return true;
  }
  return false;
}

/** Wraps a section heading with the button that copies its link */
function linkSectionHeading(heading: Element, ctx: HastVisitorContext) {
  const title = ctx.textContent(heading);
  const id = linkableId(heading, title, ctx);
  const level = heading.tagName;

  // "On this page" moves focus to the h2 it jumps to
  if (level === "h2") ctx.setProperty(heading, "tabIndex", -1);
  ctx.wrapNode(
    heading,
    h("div", { className: ["fv-anchor-h", `fv-${level}`] }, [
      copyLink(id, title, level === "h2" ? 16 : 14),
    ]),
  );
}

/** The id a heading's link and its "On this page" entry point to, or a build error naming the heading */
function linkableId(
  heading: Element,
  title: string,
  ctx: HastVisitorContext,
): string {
  const { id } = heading.properties;
  if (typeof id !== "string") {
    throw new Error("siteChrome runs after satteriHeadingIdsPlugin()");
  }
  // A title with no letters or digits slugs to nothing: its link would be `#`
  if (id === "") {
    // "On this page" lists the h2s only
    const goingNowhere =
      heading.tagName === "h2"
        ? `its link and its "On this page" entry would go nowhere`
        : "its link would go nowhere";
    throw markdownError(
      ctx.fileURL,
      heading.position,
      `the heading "${title}" has no letters or digits to make an id from, so ${goingNowhere}. Reword the heading`,
    );
  }
  if (RESERVED_IDS.has(id)) {
    throw markdownError(
      ctx.fileURL,
      heading.position,
      `the heading "${title}" gets the id "${id}", which the post page uses for its own element. Reword the heading`,
    );
  }
  return id;
}

/** The copy-link button, which sits after a heading's last word */
function copyLink(id: string, title: string, iconSize: number): Element {
  // The no-break space keeps the link on the heading's last line
  return h("span", { className: ["fv-anchor-glue"] }, [
    text("\u00a0"),
    h(
      "a",
      {
        className: ["fv-anchor", "fv-hit44"],
        href: `#${id}`,
        ariaLabel: `Copy link to section: ${title}`,
        title: "Copy link",
        dataCopyLink: "",
      },
      [
        icon("link", "fv-copy-idle", iconSize),
        icon("check", "fv-copy-done", iconSize),
      ],
    ),
  ]);
}

/** Replaces a code block's `pre` with the bar (title and Copy) above a scrollable `pre` */
function frameCodeBlock(pre: Element, ctx: HastVisitorContext) {
  const block = codeBlock(pre, ctx);
  if (!block) return;
  const { code, title, source } = block;
  const named = title ? `: ${title}` : "";

  ctx.replaceNode(
    pre,
    h("div", { className: ["fv-code"] }, [
      h("div", { className: ["fv-code-bar"] }, [
        ...(title
          ? [h("span", { className: ["fv-code-title"] }, [text(title)])]
          : []),
        copyCodeButton(named),
      ]),
      // Focusable, so the keyboard can scroll long lines; named, so that stop makes sense
      h(
        "pre",
        {
          className: ["fv-code-scroll"],
          tabIndex: 0,
          role: "region",
          ariaLabel: `Code${named}`,
        },
        [h("code", { ...code.properties }, [text(source)])],
      ),
    ]),
  );
}

/** The Copy button of a code block's bar; `named` is ": gae.py", or "" for an untitled block */
function copyCodeButton(named: string): Element {
  return h(
    "button",
    {
      type: "button",
      className: ["fv-btn", "fv-hit44", "fv-code-copy"],
      dataCopyCode: "",
    },
    [
      icon("copy", "fv-copy-idle", 15),
      icon("check", "fv-copy-done", 15),
      // Shows "Copy"; its accessible name is "Copy code: gae.py"
      h("span", { className: ["fv-copy-idle"] }, [
        text("Copy"),
        h("span", { className: ["fv-sr-only"] }, [text(` code${named}`)]),
      ]),
      h("span", { className: ["fv-copy-done"] }, [text("Copied")]),
    ],
  );
}
