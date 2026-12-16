import { expectAccessible } from "../../shared/axe";
import { test } from "../harness";
import { PAGES } from "../pages";

/*
 * Every page in `PAGES` passes axe against WCAG 2.2 AA in both appearances, on a desktop and a
 * phone window (docs/spec.md §6), the kitchen-sink post with every designed block (notes, code
 * regions and the rest) among them. It runs here only (docs/decisions.md, "The page audits run on
 * the fixture site alone").
 */

for (const { name, path } of PAGES) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${name} has no accessibility violations in the ${colorScheme} appearance`, async ({
      page,
      visit,
    }, testInfo) => {
      await visit(path);
      await expectAccessible(page, testInfo, colorScheme);
    });
  }
}
