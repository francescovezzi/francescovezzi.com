import { expect, test } from "../harness";
import { PAGES } from "../pages";

/*
 * No page scrolls sideways (docs/spec.md §12, WCAG reflow). A window's width and an engine's
 * layout decide it, so it runs in all four browsers on every page of the fixture site. It is
 * here, not on the built site, for the kitchen-sink post: an address with no place to break and
 * a code line wider than any screen are the cases an engine could let through, and a published
 * post is one template, so the site's own would add a run for each post and nothing more.
 */

for (const { name, path } of PAGES) {
  test(`${name} fits the window: nothing makes it scroll sideways`, async ({
    page,
    visit,
  }) => {
    await visit(path);
    const overflowPx = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflowPx, "horizontal overflow in px").toBe(0);
  });
}
