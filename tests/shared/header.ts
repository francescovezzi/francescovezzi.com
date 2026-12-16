import { expect, type Page } from "@playwright/test";

/*
 * The header draws where the visitor is with an underline (docs/spec.md §5): a page link marked
 * aria-current, either "page" or a post's "true" for Writing, is underlined, and no other is. The
 * wordmark is never underlined, even on Home, where it is marked: it is the header's one clay, and
 * the mark is the pages' alone. A look is what a visitor sees of a link: its underline.
 *
 * It names no page: the live specs run it on the built site's pages, the golden specs on the
 * fixture site's, which always has a post.
 */

/**
 * Expects each of Writing and About to be underlined exactly when it is marked aria-current, and
 * the wordmark never. Pair it with a check of the attribute, which this reads.
 */
export async function expectCurrentDrawn(page: Page): Promise<void> {
  const header = page.getByRole("banner");
  const read = (name: string) =>
    header.getByRole("link", { name, exact: true }).evaluate((link) => {
      const { textDecorationLine, textDecorationThickness } =
        getComputedStyle(link);
      return {
        marked: link.hasAttribute("aria-current"),
        underlined: textDecorationLine.includes("underline"),
        thickness: textDecorationThickness,
      };
    });

  for (const name of ["Writing", "About"]) {
    const link = await read(name);
    expect(
      link.underlined,
      link.marked
        ? `${name} is where the visitor is, and isn't underlined`
        : `${name} is underlined, and isn't where the visitor is`,
    ).toBe(link.marked);
    // A mark that is there but hairline reads as a link in prose (1px), not as "you are here"
    if (link.marked) expect(link.thickness, `${name}'s underline`).toBe("2px");
  }
  expect(
    (await read("Francesco Vezzi")).underlined,
    "the wordmark is never underlined",
  ).toBe(false);
}
