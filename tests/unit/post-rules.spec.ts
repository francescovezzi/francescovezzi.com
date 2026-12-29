import { expect, test } from "@playwright/test";
import {
  assertPosts,
  checkPosts,
  ContentError,
  type PostFacts,
  type RuleContext,
} from "@/lib/content/rules";
import { titleCharacters } from "@/lib/og/engine";
import { PAGE_CARD_KEYS } from "@/site";

/*
 * The rules that compare a post with the other posts and with its files. The posts here are
 * made up, so these tests never depend on what is in src/content.
 */

const TODAY = new Date("2026-06-10");

/** A post that breaks no rule, unless a test changes it */
function post(id: string, changes: Partial<PostFacts> = {}): PostFacts {
  return {
    id,
    title: `Title of ${id}`,
    date: new Date("2026-05-01"),
    draft: false,
    related: [],
    toc: false,
    sections: 0,
    ...changes,
  };
}

const CONTEXT: RuleContext = {
  today: TODAY,
  // Lora's own ranges, the ones the build uses: what a title may hold is the font's, not made up
  titleCharacters: titleCharacters(),
};

function check(posts: PostFacts[]) {
  return checkPosts(posts, CONTEXT);
}

test("posts that follow the rules have no problems", () => {
  expect(check([post("first-post"), post("second-post")])).toEqual([]);
});

test("a draft is held to the same rules, so `pnpm dev` says so", () => {
  expect(
    check([post("a", { draft: true, related: ["x"], title: "Sim→Real" })]),
  ).toHaveLength(2);
});

test.describe("the file name", () => {
  test("is a slug: lowercase words joined by single hyphens", () => {
    for (const id of ["a", "a-b", "post-2", "2026-recap", "a1-b2-c3"]) {
      expect(check([post(id)]), id).toEqual([]);
    }
  });

  test("anything else is refused, and the message names the file", () => {
    for (const id of [
      "My Post",
      "my_post",
      "Post",
      "post-",
      "-post",
      "a--b",
      "café",
      "a.b",
    ]) {
      expect(check([post(id)]), id).toEqual([
        expect.stringContaining(`src/content/writing/${id}.md:`),
      ]);
    }
  });

  test("is not the name of a page's link-preview card, which a post's card would replace", () => {
    for (const id of PAGE_CARD_KEYS) {
      expect(check([post(id)]), id).toEqual([
        expect.stringContaining(`src/content/writing/${id}.md:`),
      ]);
    }
  });
});

test.describe("titles", () => {
  test("must differ between posts, whatever the case or spacing", () => {
    const problems = check([
      post("a", { title: "Same title" }),
      post("b", { title: "same   Title" }),
      post("c", { title: "Another" }),
    ]);
    expect(problems).toEqual([
      expect.stringMatching(
        /^src\/content\/writing\/a\.md and src\/content\/writing\/b\.md: both are titled "Same title"/,
      ),
    ]);
  });

  test("a draft counts too: it will be published under that title", () => {
    expect(
      check([
        post("a", { title: "T" }),
        post("b", { title: "T", draft: true }),
      ]),
    ).toHaveLength(1);
  });
});

test.describe("related posts", () => {
  test("may name other published posts, and a draft may name a draft", () => {
    expect(
      check([
        post("a", { related: ["b"] }),
        post("b", { related: ["a"] }),
        post("c", { draft: true, related: ["a", "d"] }),
        post("d", { draft: true }),
      ]),
    ).toEqual([]);
  });

  test("a slug no post has, or the post itself, is refused, naming the file", () => {
    expect(check([post("a", { related: ["typo", "a"] })])).toEqual([
      'src/content/writing/a.md: related names "typo", but there is no src/content/writing/typo.md',
      'src/content/writing/a.md: related names "a", which is this post',
    ]);
  });

  test("a published post can't name a draft, which the built site leaves out", () => {
    expect(
      check([post("a", { related: ["b"] }), post("b", { draft: true })]),
    ).toEqual([
      'src/content/writing/a.md: related names "b", which is a draft, left out of the built site',
    ]);
  });
});

test.describe("the characters of a title", () => {
  const titled = (title: string, changes: Partial<PostFacts> = {}) =>
    check([post("a", { title, ...changes })]);

  test("letters of the Latin alphabets, and the punctuation of running text, are drawn", () => {
    for (const title of [
      "Reading an IMU: a field guide",
      "Café, naïve and Zürich",
      "Łódź & Çanakkale",
      "A title — with “quotes” and it’s",
      "100% (really) … 3×",
    ]) {
      expect(titled(title), title).toEqual([]);
    }
  });

  test("a character the card's font lacks is refused, with its code point and the file", () => {
    expect(titled("Sim→Real")).toEqual([
      expect.stringMatching(
        /^src\/content\/writing\/a\.md: the title has "→" \(U\+2192\), which the link-preview card can't draw/,
      ),
    ]);
    expect(titled("π in the loop")).toEqual([
      expect.stringContaining('"π" (U+03C0)'),
    ]);
    expect(titled("Robots 🤖")).toEqual([
      expect.stringContaining('"🤖" (U+1F916)'),
    ]);
  });

  test("each such character is listed once, in one problem", () => {
    const [problem, ...rest] = titled("a→b→c ≈ π");
    expect(rest).toEqual([]);
    expect(problem).toContain('"→" (U+2192), "≈" (U+2248), "π" (U+03C0)');
  });
});

test.describe("covers", () => {
  const withCover = (width: number, height: number) =>
    check([post("a", { cover: { width, height } })]);

  test("a landscape image at least 1600×1000 and 16:9 or wider fits", () => {
    expect(withCover(2400, 1028)).toEqual([]); // 21:9, the widest the page crops to
    expect(withCover(1920, 1080)).toEqual([]); // exactly 16:9
    expect(withCover(1778, 1000)).toEqual([]); // the smallest 16:9 that is 1000px tall
  });

  test("one too short for the square crop search engines get would be upscaled", () => {
    expect(withCover(1600, 900)).toEqual([
      expect.stringContaining("the cover is 1600×900"),
    ]);
    expect(withCover(2400, 999)).toHaveLength(1);
  });

  test("a narrower one is blurry at full size", () => {
    expect(withCover(1599, 800)).toEqual([
      expect.stringContaining("the cover is 1599×800"),
    ]);
  });

  test("a squarer one doesn't crop to the page's 16:9 and 21:9", () => {
    expect(withCover(2000, 1200)).toHaveLength(1);
    expect(withCover(2000, 2000)).toHaveLength(1);
    expect(withCover(1600, 2400)).toHaveLength(1);
  });

  test("the message names the smallest 16:9 cover, which is wider than the minimum width", () => {
    // 1600×1000 is 16:10: it has the width and the height, and still isn't wide enough
    expect(withCover(1600, 1000)).toEqual([
      expect.stringContaining("the smallest 16:9 is 1778×1000"),
    ]);
  });
});

test.describe("figures", () => {
  const withFigure = (width: number) =>
    check([
      post("a-post", {
        figures: [{ src: "../../assets/posts/a-post/jump.png", width }],
      }),
    ]);

  test("one as wide as the column fits, whatever its height", () => {
    expect(withFigure(640)).toEqual([]);
    expect(withFigure(4000)).toEqual([]);
  });

  test("a path that is no figure image (a GIF, an SVG, a file outside the figures' folder) is refused, and the message names the file and the figure", () => {
    expect(
      check([
        post("a-post", {
          figures: [
            { src: "../../assets/posts/a-post/jump.gif", width: undefined },
          ],
        }),
      ]),
    ).toEqual([
      "src/content/writing/a-post.md: the figure ../../assets/posts/a-post/jump.gif is not an image the build takes: a figure's image is a JPEG, PNG, WebP or AVIF file in src/assets/posts/<slug>/, and the file has to be there (a GIF or an SVG isn't designed)",
    ]);
  });

  test("a post with no figure has nothing to check", () => {
    expect(check([post("a"), post("b", { figures: [] })])).toEqual([]);
  });

  test("a narrower one would be stretched, and the message names the file, the image and the width to use", () => {
    expect(withFigure(639)).toEqual([
      "src/content/writing/a-post.md: the figure ../../assets/posts/a-post/jump.png is 639px wide. Use one at least 640px wide, the column's width: a narrower one would be stretched (1280px is sharp on a high-density screen too)",
    ]);
  });

  test("each narrow figure is listed, and the wide ones beside it are not", () => {
    const problems = check([
      post("a-post", {
        figures: [
          { src: "../../assets/posts/a-post/one.png", width: 500 },
          { src: "../../assets/posts/a-post/two.png", width: 1920 },
          { src: "../../assets/posts/a-post/three.png", width: 639 },
        ],
      }),
    ]);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain("one.png is 500px wide");
    expect(problems[1]).toContain("three.png is 639px wide");
  });
});

test.describe("'On this page'", () => {
  test("a post that asks for it with no ## section to list is refused, and the message names the file", () => {
    expect(check([post("a-post", { toc: true, sections: 0 })])).toEqual([
      'src/content/writing/a-post.md: toc: true, but the post has no ## section for "On this page" to list. Add a section, or remove toc',
    ]);
  });

  test("one section is enough, and a post that doesn't ask for it needs none", () => {
    expect(check([post("a", { toc: true, sections: 1 })])).toEqual([]);
    expect(check([post("b", { toc: false, sections: 0 })])).toEqual([]);
  });
});

test("the build fails once, listing every problem of every post", () => {
  const broken = [
    post("Bad Name", { title: "Same" }),
    post("b", { title: "Same", date: new Date("2062-01-01") }),
  ];
  expect(() => assertPosts(broken, CONTEXT)).toThrow(ContentError);
  expect(() => assertPosts(broken, CONTEXT)).toThrow(
    /The posts have 3 problems:\n\n {2}- src\/content\/writing\/Bad Name\.md[\s\S]*b\.md[\s\S]*both are titled/,
  );
  expect(() => assertPosts([post("only")], CONTEXT)).not.toThrow();
});
