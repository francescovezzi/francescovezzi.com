import { test } from "../harness";
import { expectFocusRings } from "../../shared/focus";
import { PAGES } from "../pages";

/*
 * Every control of the fixture site's pages shows a focus ring that nothing cuts off (docs/spec.md
 * §12), on a desktop and a phone window: the rows of the lists, the TOC rows, the code regions and
 * the Copy buttons are all on the frozen posts. The geometry is tests/shared/focus.ts's. It runs
 * here only (docs/decisions.md, "The page audits run on the fixture site alone").
 */

for (const { name, path } of PAGES) {
  test(`every control of ${name} shows a focus ring that nothing cuts off`, async ({
    page,
    visit,
  }) => {
    await visit(path);
    await expectFocusRings(page);
  });
}
