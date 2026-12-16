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
    tags: ["robotics"],
    toc: false,
    sections: 0,
    ...changes,
  };
}

/** The tags posts may use in these tests */
const TAGS = {
  robotics: "Robotics",
  "reinforcement-learning": "Reinforcement Learning",
  cpp: "C++",
};

const CONTEXT: RuleContext = {
  today: TODAY,
  tags: TAGS,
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
    check([post("a", { draft: true, tags: ["x"], title: "Sim→Real" })]),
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

test.describe("tags", () => {
  test("a tag that isn't in the list is refused, naming the post, the file and the choices", () => {
    expect(check([post("a", { tags: ["robotcs"] })])).toEqual([
      'src/content/writing/a.md: the tag "robotcs" isn\'t in src/content/tags.json. Use one of robotics, reinforcement-learning, cpp, or add it to src/content/tags.json',
    ]);
  });

  test("a label written in place of its slug is refused too, so a tag has one spelling", () => {
    for (const tag of ["Robotics", "Reinforcement Learning", "C++"]) {
      expect(check([post("a", { tags: [tag] })]), tag).toEqual([
        expect.stringContaining(`the tag "${tag}" isn't in`),
      ]);
    }
  });

  test("every unknown tag of a post is reported", () => {
    expect(check([post("a", { tags: ["x", "robotics", "y"] })])).toHaveLength(
      2,
    );
  });

  test("a name that Object has is not a tag", () => {
    expect(check([post("a", { tags: ["constructor"] })])).toHaveLength(1);
  });

  test("a blank label in the list is reported with the posts' problems", () => {
    const problems = checkPosts([post("a")], {
      ...CONTEXT,
      tags: { ...TAGS, blank: " " },
    });
    expect(problems).toEqual([
      'src/content/tags.json: the label of "blank" is blank',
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
