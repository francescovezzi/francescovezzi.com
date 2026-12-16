import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "@playwright/test";
import { redirectFileProblems, type RedirectContext } from "@/lib/redirects";
import { redirectsInDist } from "@/lib/redirects-integration";

/*
 * What the build refuses in public/_redirects (docs/testing.md, Rename or delete a published
 * one): a rule that would break a published address or never run. The files here are made up; the
 * build runs the same check on the real one, and tests/build/redirects.spec.ts shows what the
 * server answers.
 */

const PAGES = new Set(["/", "/writing/", "/writing/new-post/", "/about/"]);
const context: RedirectContext = {
  pageExists: (path) => PAGES.has(path.replace(/\/?$/, "/")),
};

const problemsOf = (text: string) => redirectFileProblems(text, context);

const GOOD = [
  "/writing/old-post/ /writing/new-post/ 301",
  "/writing/old-post /writing/new-post/ 301",
].join("\n");

test("a moved post with both spellings is fine, and comments and blank lines are ignored", () => {
  expect(problemsOf(`# moved in June\n\n${GOOD}\n`)).toEqual([]);
  expect(problemsOf("")).toEqual([]);
  expect(problemsOf(GOOD.replaceAll("new-post/", "new-post/#part"))).toEqual(
    [],
  );
});

test("a line is from, to and 301: a 302 would be temporary", () => {
  expect(problemsOf("/a/ /writing/")).toEqual([
    expect.stringContaining('line 1: write "<from> <to> 301"'),
  ]);
  expect(problemsOf(GOOD.replaceAll("301", "302"))[0]).toContain(
    "the status is 301",
  );
});

test("each address is written with and without its trailing slash, to the same page", () => {
  expect(problemsOf("/writing/old-post/ /writing/new-post/ 301")).toEqual([
    expect.stringContaining("add the same rule for /writing/old-post"),
  ]);
  expect(
    problemsOf(
      "/writing/old-post/ /writing/new-post/ 301\n/writing/old-post /writing/ 301",
    ).join("\n"),
  ).toContain("both spellings go to the same page");
});

test("the target is a page of this site that exists, and not another redirect", () => {
  expect(problemsOf(GOOD.replaceAll("new-post", "typo"))).toEqual([
    expect.stringContaining("nothing is served at /writing/typo/"),
    expect.stringContaining("nothing is served at /writing/typo/"),
  ]);
  expect(
    problemsOf("/a/ https://example.com/ 301\n/a https://example.com/ 301"),
  ).not.toEqual([]);

  const chain = [
    "/a/ /writing/old-post/ 301",
    "/a /writing/old-post/ 301",
    GOOD,
  ];
  expect(problemsOf(chain.join("\n")).join("\n")).toContain("redirects again");
});

test("a page that exists can't be redirected away, and one rule is one plain address", () => {
  expect(problemsOf("/about/ /writing/ 301\n/about /writing/ 301")).toEqual([
    expect.stringContaining("a page is served at /about/"),
    expect.stringContaining("a page is served at /about"),
  ]);
  expect(problemsOf(`${GOOD}\n${GOOD}`).join("\n")).toContain("has two rules");
  expect(
    problemsOf("/writing/* /writing/ 301\n/writing/*/ /writing/ 301"),
  ).not.toEqual([]);
});

test.describe("on a built site", () => {
  let dist: string;
  test.beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), "dist-"));
  });
  test.afterEach(() => rmSync(dist, { recursive: true }));

  const built = (files: Record<string, string>) => {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dist, name)), { recursive: true });
      writeFileSync(join(dist, name), content);
    }
  };

  test("the pages in the folder are the ones a rule may point at", () => {
    built({
      "index.html": "",
      "writing/new-post/index.html": "",
      _redirects: GOOD,
    });
    expect(redirectsInDist(dist)).toEqual([]);

    built({ _redirects: GOOD.replaceAll("new-post", "typo") });
    expect(redirectsInDist(dist)).toHaveLength(2);
  });
});
