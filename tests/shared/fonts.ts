import { expect, type Page } from "@playwright/test";

/*
 * The faces a page is set in (docs/spec.md §5, §8). A webfont that fails to load, or whose name
 * the CSS misspells, draws the page in a fallback that looks almost right, and a screenshot taken
 * then would record the fallback as the design. So this reads what the visitor gets: for every
 * rendered piece of text, the first family of its stack, and whether the browser has loaded a
 * face of that family.
 *
 * It names no page: the spec that runs it opens the pages and names the faces.
 */

/** The first family of every rendered text's font stack, and the families the browser has loaded */
async function readFaces(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const unquote = (name: string) => name.trim().replace(/^["']|["']$/g, "");
    const used = new Set<string>();
    for (const element of document.body.querySelectorAll("*")) {
      // Text that isn't drawn (a hidden state, a closed disclosure) loads no face
      if (element.getClientRects().length === 0) continue;
      const hasText = [...element.childNodes].some(
        (node) =>
          node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim(),
      );
      if (!hasText) continue;
      const [first = ""] = getComputedStyle(element).fontFamily.split(",");
      used.add(unquote(first));
    }
    const loaded = new Set(
      [...document.fonts]
        .filter((face) => face.status === "loaded")
        .map((face) => unquote(face.family)),
    );
    return { used: [...used], loaded: [...loaded] };
  });
}

/**
 * Expects the page to be set in each of these families, and every webfont it uses to have loaded.
 * Generic and system families (a button's default, `system-ui`) are no webfont: only a family the
 * page declares a face for has to have loaded.
 */
export async function expectSetIn(
  page: Page,
  families: readonly string[],
): Promise<void> {
  const { used, loaded } = await readFaces(page);
  const declared = await page.evaluate(
    () => new Set([...document.fonts].map((face) => face.family)).size > 0,
  );
  expect(declared, "the page declares webfonts").toBe(true);

  for (const family of families) {
    expect.soft(used, `text set in ${family}`).toContain(family);
    expect.soft(loaded, `a loaded face of ${family}`).toContain(family);
  }
  // The faces of the page's own stacks that are not system ones must all have loaded
  const webfonts = await page.evaluate(() =>
    [...document.fonts].map((face) => face.family.replace(/^["']|["']$/g, "")),
  );
  for (const family of used.filter((name) => webfonts.includes(name))) {
    expect
      .soft(loaded, `${family} is used, so it must have loaded`)
      .toContain(family);
  }
}
