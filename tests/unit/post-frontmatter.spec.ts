import { expect, test } from "@playwright/test";
import { z } from "astro/zod";
import { postFrontmatter, TITLE_MAX } from "@/lib/content/frontmatter";
import { SEARCH_RESULT } from "@/lib/seo";

/*
 * The frontmatter a post may have. Astro's image() gives the schema a file name, so a plain
 * string stands in for it here.
 */
const schema = postFrontmatter(() => z.string());

const post = {
  title: "A post",
  date: "2026-06-04",
  excerpt: "What it says.",
};

/** The messages of a failed parse, with the field each one is about */
function problems(data: unknown): string[] {
  const result = schema.safeParse(data);
  if (result.success) return [];
  return result.error.issues.map(
    (issue) => `${issue.path.join(".")}: ${issue.message}`,
  );
}

test("a post with a title, a date and an excerpt is complete", () => {
  expect(problems(post)).toEqual([]);
});

test("blank text is refused", () => {
  expect(problems({ ...post, title: "  " })).toEqual([
    expect.stringContaining("title:"),
  ]);
  expect(problems({ ...post, excerpt: "" })).toEqual([
    expect.stringContaining("excerpt:"),
  ]);
});

test.describe("length", () => {
  const EXCERPT_MAX = SEARCH_RESULT.description;

  test("a title and an excerpt at the limit pass", () => {
    expect(
      problems({
        ...post,
        title: "x".repeat(TITLE_MAX),
        excerpt: "x".repeat(EXCERPT_MAX),
      }),
    ).toEqual([]);
  });

  for (const { key, max, over, why } of [
    { key: "title", max: TITLE_MAX, over: 1, why: "page title" },
    { key: "excerpt", max: EXCERPT_MAX, over: 5, why: "meta description" },
  ]) {
    test(`${key} over the limit fails, and the message says by how much and why`, () => {
      expect(problems({ ...post, [key]: "x".repeat(max + over) })).toEqual([
        expect.stringMatching(
          new RegExp(
            `^${key}: The ${key} is ${max + over} characters, ${over} over the limit of ${max}: .*${why}`,
          ),
        ),
      ]);
    });
  }
});

test("a key the schema doesn't know fails, so a typo can't drop a field", () => {
  expect(problems({ ...post, drafts: true })).toEqual([
    expect.stringContaining("drafts"),
  ]);
  expect(problems({ ...post, slug: "mine" })).not.toEqual([]);
});

test.describe("related", () => {
  test("names at most as many posts as Keep reading shows", () => {
    expect(problems({ ...post, related: ["a", "b"] })).toEqual([]);
    expect(problems({ ...post, related: ["a", "b", "c"] })).toEqual([
      'related: "Keep reading" shows 2 posts: name no more than that',
    ]);
  });

  test("a post can't be listed twice", () => {
    expect(problems({ ...post, related: ["a", "a"] })).toEqual([
      "related: A post is listed twice",
    ]);
  });
});

test.describe("cover", () => {
  const cover = {
    src: "../../assets/covers/a.jpg",
    alt: "",
    caption: "A chart.",
  };

  test("with alt text or with a caption describes itself", () => {
    expect(problems({ ...post, cover })).toEqual([]);
    expect(
      problems({
        ...post,
        cover: { src: cover.src, alt: "A chart of reward." },
      }),
    ).toEqual([]);
  });

  test('alt "" needs a caption, which is what describes the image then', () => {
    expect(problems({ ...post, cover: { src: cover.src, alt: "" } })).toEqual([
      expect.stringContaining("cover.caption:"),
    ]);
    // Blank spaces are no caption
    expect(problems({ ...post, cover: { ...cover, caption: "   " } })).toEqual([
      expect.stringContaining("cover.caption:"),
    ]);
  });

  test("alt can't be a copy of the caption, or blank", () => {
    expect(
      problems({ ...post, cover: { ...cover, alt: " A chart. " } }),
    ).toEqual([
      "cover.alt: alt describes the image: never a copy of the caption",
    ]);
    expect(problems({ ...post, cover: { ...cover, alt: "   " } })).toEqual([
      expect.stringContaining("cover.alt:"),
    ]);
  });
});
