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
  ["an image", "![Alt](/x.png)", "test.md:1:1: Images"],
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
