import { KITCHEN_SINK_PATH } from "./expected";
import { test } from "./harness";
import { PAGES } from "./pages";
import { NOT_FOUND_PATH } from "../shared/pages";
import { expectSetIn } from "../shared/fonts";

/*
 * The fixture site's pages are set in Google Sans and Lora, the header's wordmark in Nunito (every
 * page but the 404, which has no header), and a post's code in JetBrains Mono, with every webfont
 * they use loaded (tests/shared/fonts.ts). The screenshots are taken from
 * these pages: a fallback face would be recorded as the design. Which page preloads which face is
 * tests/e2e/fonts.spec.ts's.
 */

for (const { name, path } of PAGES) {
  test(`${name} is set in the site's faces, with every webfont it uses loaded`, async ({
    page,
    visit,
  }) => {
    await visit(path);
    // The kitchen-sink post is the one that shows every designed block, code included
    const code = path === KITCHEN_SINK_PATH ? ["JetBrains Mono"] : [];
    const wordmark = path === NOT_FOUND_PATH ? [] : ["Nunito"];
    await expectSetIn(page, ["Google Sans", "Lora", ...wordmark, ...code]);
  });
}
