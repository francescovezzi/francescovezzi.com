import { expect, test } from "@playwright/test";

/*
 * The About page (docs/spec.md §5): who the author is in a few paragraphs, with links to where the
 * work can be seen. Its look is the golden screenshots' and its accessibility axe's
 * (tests/golden/layouts/accessibility.spec.ts).
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/about/");
});

test("About greets the visitor, shows the author and says who they are", async ({
  page,
}) => {
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Ciao! I’m Francesco.",
  );
  // The greeting is Italian, so a screen reader pronounces it so
  await expect(
    main.getByRole("heading", { level: 1 }).locator('[lang="it"]'),
  ).toHaveText("Ciao!");
  await expect(
    main.getByRole("img", { name: "Portrait of Francesco Vezzi" }),
  ).toBeVisible();

  // The paragraphs under the title are the page's content: a visitor reads who the author is
  await expect(main.getByRole("paragraph").first()).toBeVisible();

  // The portrait is drawn above the title on a phone (about-layout.spec.ts), but a screen reader
  // meets the title first: only the document's order tells the two apart
  expect(
    await main
      .locator("h1, img")
      .evaluateAll((elements) => elements.map((element) => element.tagName)),
  ).toEqual(["H1", "IMG"]);
});

test("About's links to the author's work open in a new tab, and say so", async ({
  page,
}) => {
  const links = [
    ["Lab0", "https://lab0.com/"],
    ["demo", "https://www.youtube.com/watch?v=g4qCr0GcAtA"],
    ["paper", "https://arxiv.org/abs/2309.09682"],
    ["code", "https://github.com/francescovezzi/quadruped-springs"],
  ] as const;

  for (const [name, href] of links) {
    const link = page
      .getByRole("main")
      .getByRole("link", { name: new RegExp(`^${name}\\b`) });
    await expect.soft(link, name).toHaveAttribute("href", href);
    await expect.soft(link, name).toHaveAttribute("target", "_blank");
    // Opening a page of someone else's must not hand it the opener
    await expect.soft(link, name).toHaveAttribute("rel", /\bnoopener\b/);
    await expect.soft(link, name).toHaveAttribute("rel", /\bnoreferrer\b/);
    await expect(
      link,
      `${name} says it opens in a new tab`,
    ).toHaveAccessibleName(/\(opens in new tab\)$/);
  }
});
