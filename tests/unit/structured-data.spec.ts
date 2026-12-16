import { expect, test } from "@playwright/test";
import { jsonLd } from "@/lib/seo";

/*
 * The structured data in a post's head (docs/spec.md §7), the one case a rendered page can't show.
 * The data is a JSON-LD block in the page's HTML, so a title such as "Why </script> is a bad
 * word" would end the block early and leave the rest of it as markup for the browser and for
 * crawlers. The build allows such a title, and no frozen post has one: a fixture is never edited
 * for a test, so the many cases run here on the text that lands in the page, which is what a
 * crawler reads. The fields every post's data holds are checked on the built pages
 * (tests/shared/head.ts).
 */

test("a title that contains </script> can't end the structured data block early", () => {
  const text = jsonLd({
    "@type": "BlogPosting",
    headline: "</script><script>alert(1)</script>",
  });
  expect(text).not.toContain("<");
  expect(JSON.parse(text)).toMatchObject({
    headline: "</script><script>alert(1)</script>",
  });
});
