import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { expect, test } from "@playwright/test";
import { siteMarkdown } from "@/lib/markdown/site";
/*
 * The site's Markdown pipeline (docs/spec.md §4): what the build refuses, and the few things the
 * markup must keep for the page to work. How a block looks is the golden screenshots'; how the
 * copy buttons behave is the golden post-copy tests'.
 */

// Astro's renderer, configured the way astro.config.ts configures it
const renderer = await createSatteriMarkdownProcessor({
  syntaxHighlight: false,
  ...siteMarkdown,
});
const FILE = pathToFileURL(join(process.cwd(), "src/content/writing/test.md"));

async function render(markdown: string) {
  return renderer.render(markdown, { fileURL: FILE });
}

// A figure's image has to exist, so these posts sit beside the fixture site's figures
const FIXTURE_POST = pathToFileURL(
  join(process.cwd(), "tests/golden/site/content/writing/test.md"),
);
const IMAGE = "../../assets/posts/kitchen-sink/learning-curve.png";

/** A figure block with the attributes as written, and the caption lines if any */
const figure = (attributes: string, ...caption: string[]) =>
  [`:::figure{${attributes}}`, ...caption, ":::"].join("\n");

async function renderFigure(markdown: string) {
  return renderer.render(markdown, { fileURL: FIXTURE_POST });
}

test("a list keeps role=list, which Safari drops under list-style: none", async () => {
  expect((await render("- One\n- Two")).code).toContain('<ul role="list">');
});

test.describe("heading ids", () => {
  for (const text of ["✨", "???"]) {
    test(`fail the build when "${text}" leaves nothing to make an id from`, async () => {
      await expect(render(`## ${text}`)).rejects.toThrow(
        `test.md:1:1: the heading "${text}" has no letters or digits to make an id from, so its link and its "On this page" entry would go nowhere`,
      );
    });
  }

  test('name only the link when the heading is an h3, which "On this page" doesn\'t list', async () => {
    await expect(render("## Section\n\n### ✨")).rejects.toThrow(
      /test\.md:3:1: the heading "✨" has no letters or digits to make an id from, so its link would go nowhere\./,
    );
  });

  for (const [text, id] of [
    ["Main", "main"],
    ["TOC label", "toc-label"],
    ["Keep reading", "keep-reading"],
    ["Moon cut", "moon-cut"],
  ]) {
    test(`fail the build when they clash with the page's own id "${id}"`, async () => {
      await expect(render(`## ${text}`)).rejects.toThrow(
        `test.md:1:1: the heading "${text}" gets the id "${id}"`,
      );
    });
  }
});

/** Markdown the design doesn't cover, and what the build error must say */
const UNDESIGNED: [name: string, markdown: string, error: string][] = [
  ["a # heading", "# Title", "test.md:1:1: `#` headings aren't designed"],
  ["a #### heading", "Text\n\n#### Deep", "test.md:3:1: `####` headings"],
  ["an ordered list", "1. One\n2. Two", "test.md:1:1: Ordered lists"],
  ["a task list", "- [ ] Todo", "test.md:1:1: Task lists"],
  ["a loose list", "- One\n\n- Two", "test.md:1:1: List items sit together"],
  [
    "a nested list",
    "- One\n  - Nested",
    "test.md:1:1: A list item is one paragraph",
  ],
  [
    "a code block in a list item",
    "- One\n  ```py\n  x = 1\n  ```",
    "test.md:1:1: A list item is one paragraph",
  ],
  [
    "a heading in a list item",
    "- One\n  ## Heading",
    "test.md:1:1: A list item is one paragraph",
  ],
  ["a blockquote", "> Quoted", "test.md:1:1: Blockquotes"],
  ["a table", "| a | b |\n| - | - |\n| 1 | 2 |", "test.md:1:1: Tables"],
  [
    "an image in Markdown's own syntax",
    "![Alt](/x.png)",
    "test.md:1:1: A picture in the text is a :::figure block",
  ],
  ["a footnote", "Text[^1]\n\n[^1]: Note.", "test.md:1:5: Footnotes"],
  ["raw HTML", "<div>Raw</div>", "test.md:1:1: Raw HTML"],
  ["inline HTML", "A <b>bold</b> move", "test.md:1:3: Raw HTML"],
  ["a horizontal rule", "Text\n\n***\n\nMore", "test.md:3:1: Horizontal rules"],
  ["strikethrough", "A ~~gone~~ word", "test.md:1:3: Strikethrough"],
  [
    "an unknown block directive",
    ":::warning\nCareful.\n:::",
    "test.md:1:1: `:::warning` isn't designed",
  ],
  [
    "a leaf directive",
    "::youtube[Video]",
    "test.md:1:1: `::youtube` isn't designed",
  ],
  [
    "a stray :word in prose",
    "A :stray word",
    "test.md:1:3: `:stray` reads as a directive",
  ],
  [
    "a time in prose",
    "At 10:30 sharp",
    "test.md:1:6: `:30` reads as a directive",
  ],
  [
    "a key:value pair in prose",
    "Pass key:value here",
    "test.md:1:9: `:value` reads as a directive",
  ],
  [
    "a labelled note",
    ":::note[Heads up]\nText.\n:::",
    "test.md:1:1: `:::note` takes no [label]",
  ],
  [
    "a note with attributes",
    ":::note{.wide}\nText.\n:::",
    "test.md:1:1: `:::note` takes no [label]",
  ],
  [
    "a note with two paragraphs",
    ":::note\nOne.\n\nTwo.\n:::",
    "test.md:1:1: `:::note` holds exactly one paragraph",
  ],
  [
    "a pull quote holding a list",
    ":::pullquote\n- One\n:::",
    "test.md:1:1: `:::pullquote` holds exactly one paragraph",
  ],
  [
    "a code block without a language",
    "```\ncode\n```",
    "test.md:1:1: Give the code block a language",
  ],
  [
    "an indented code block",
    "Text\n\n    code",
    "test.md:3:1: Give the code block a language",
  ],
  [
    "a code block with other options",
    "```py {1,3}\nx = 1\n```",
    "test.md:1:1: Code blocks take only a title",
  ],
  [
    "a ### before any ##",
    "Text\n\n### Detail",
    "test.md:3:1: A `###` sub-section belongs under a `##` section",
  ],
  [
    "a full link to the site's own page",
    "See [about](https://francescovezzi.com/about/)",
    "test.md:1:5: Link to the site's own pages with a root-relative path such as /about/, not https://francescovezzi.com/about/",
  ],
  [
    "a reference-style link to the site's own page",
    "See [about][a]\n\n[a]: https://francescovezzi.com/about/",
    "test.md:3:1: Link to the site's own pages with a root-relative path such as /about/, not https://francescovezzi.com/about/",
  ],
  [
    "a link to the site's www address",
    "[home](http://www.francescovezzi.com)",
    "test.md:1:1: Link to the site's own pages",
  ],
  [
    "a protocol-relative link to the site",
    "[home](//francescovezzi.com/writing/)",
    "test.md:1:1: Link to the site's own pages",
  ],
  [
    "a link to another site in a heading",
    "## The [docs](https://example.com/)",
    "test.md:1:8: a link to another site in a heading isn't designed",
  ],
  [
    "a link to another site in bold in a heading",
    "## A section\n\n### The **[docs](https://example.com/)**",
    "test.md:3:11: a link to another site in a heading isn't designed",
  ],
];

test.describe("undesigned Markdown fails the build", () => {
  for (const [name, markdown, error] of UNDESIGNED) {
    test(name, async () => {
      await expect(render(markdown)).rejects.toThrow(error);
    });
  }
});

/** A `:::figure` the author got wrong, and what the build tells them */
const BAD_FIGURES: [name: string, markdown: string, error: string][] = [
  [
    "attributes broken over two lines, which the parser then doesn't read",
    `:::figure{src="${IMAGE}"\n alt="Alt"}\n:::`,
    "Keep the {attributes} on the line of `:::figure`",
  ],
  [
    "a figure with no attributes",
    ":::figure\n:::",
    'test.md:1:1: `:::figure` needs src="…"',
  ],
  [
    "an image on another site",
    figure(`src="https://example.com/x.png" alt="Alt"`),
    "written relative to the post (../../assets/posts/<slug>/jump.png), not https://example.com/x.png",
  ],
  [
    "a file name with a space, which the address would escape",
    figure(`src="../../assets/posts/kitchen-sink/my chart.png" alt="Alt"`),
    `a figure's file name has lowercase letters, digits, "-", "_" and "." only: ../../assets/posts/kitchen-sink/my chart.png has another character`,
  ],
  [
    "a file name in capitals, which a camera writes (IMG_1234.JPG)",
    figure(`src="../../assets/posts/kitchen-sink/IMG_1234.JPG" alt="Alt"`),
    "kitchen-sink/IMG_1234.JPG has another character. Rename the file and write its new path",
  ],
  [
    "an image that isn't there",
    figure(`src="../../assets/posts/kitchen-sink/missing.png" alt="Alt"`),
    "the figure's image ../../assets/posts/kitchen-sink/missing.png doesn't exist: there is no file at tests/golden/site/assets/posts/kitchen-sink/missing.png",
  ],
  [
    "no alt text",
    figure(`src="${IMAGE}"`, "A caption."),
    '`:::figure` needs alt="…": what the image shows, or alt="" when the caption says it all',
  ],
  [
    'alt "" and no caption',
    figure(`src="${IMAGE}" alt=""`),
    'A figure with alt "" needs a caption: without alt text, the caption is what describes it',
  ],
  [
    "an attribute besides src and alt",
    figure(`src="${IMAGE}" alt="Alt" class="wide"`),
    "takes the attributes src and alt and no others, but has `class`",
  ],
  [
    "a double quote inside alt, which ends it early",
    figure(`src="${IMAGE}" alt="The "best" run"`),
    "A double quote inside alt ends it early: use a single quote or a curly one instead",
  ],
  [
    "a caption of two paragraphs",
    figure(`src="${IMAGE}" alt="Alt"`, "One.", "", "Two."),
    "`:::figure` holds its caption, one paragraph, and nothing else",
  ],
  [
    "a list instead of a caption",
    figure(`src="${IMAGE}" alt="Alt"`, "- One"),
    "`:::figure` holds its caption, one paragraph, and nothing else",
  ],
];

test.describe("a figure the author got wrong fails the build", () => {
  for (const [name, markdown, error] of BAD_FIGURES) {
    test(name, async () => {
      await expect(renderFigure(markdown)).rejects.toThrow(error);
    });
  }

  test("and the message names the line of the figure, not of the post's start", async () => {
    await expect(
      renderFigure(`Some text.\n\n${figure('src="../../x.png" alt="Alt"')}`),
    ).rejects.toThrow("test.md:3:1:");
  });
});

test.describe("a figure the design covers", () => {
  // What the page shows for each, besides the figure itself
  const FIGURES: [name: string, markdown: string, shows: string[]][] = [
    [
      "with a caption",
      figure(`src="${IMAGE}" alt="Alt"`, "A caption."),
      ["<figcaption>A caption.</figcaption>"],
    ],
    [
      'with alt "" and a caption that says it all',
      figure(`src="${IMAGE}" alt=""`, "A caption."),
      ["<figcaption>A caption.</figcaption>"],
    ],
    [
      "whose caption has a link, code and emphasis",
      figure(
        `src="${IMAGE}" alt="Alt"`,
        "**Figure 1.** The *run*, `pnpm dev` and [a source](https://example.com/).",
      ),
      [
        "<figcaption>",
        "<em>run</em>",
        "pnpm dev</code>",
        'href="https://example.com/"',
      ],
    ],
    [
      "whose alt runs over two lines",
      figure(`src="${IMAGE}" alt="Two\n lines"`),
      ["Two lines"],
    ],
  ];

  for (const [name, markdown, shows] of FIGURES) {
    test(name, async () => {
      const { code } = await renderFigure(markdown);
      expect(code).toContain('<figure class="fv-figure">');
      for (const html of shows) expect(code).toContain(html);
    });
  }

  test("with no caption, has no figcaption", async () => {
    const { code } = await renderFigure(figure(`src="${IMAGE}" alt="Alt"`));
    expect(code).toContain('<figure class="fv-figure">');
    expect(code).not.toContain("<figcaption");
  });
});

test.describe("headings and links in a post", () => {
  test("each post counts its own sections", async () => {
    await render("## First post");
    // The second post has no ## of its own: the first one's must not count
    await expect(render("### Second post")).rejects.toThrow(
      "A `###` sub-section belongs under a `##` section",
    );
  });

  test("root-relative links, other sites and mail links pass", async () => {
    const markdown =
      "[a](/about/) [b](/writing/some-post/#part) [c](https://example.com/x) [d](mailto:me@example.com) [e](https://notfrancescovezzi.com)";
    await expect(render(markdown)).resolves.toBeDefined();
  });

  test("a heading may link to the site's own page", async () => {
    await expect(
      render("## Back to [writing](/writing/)"),
    ).resolves.toBeDefined();
  });
});
