import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { TITLE_MAX } from "@/lib/content/frontmatter";
import { MARK_COLORS } from "@/lib/mark/colors";
import type { OgCard } from "@/lib/og/card";
import { renderOgPng } from "@/lib/og/render";
import { NIGHT_COLORS } from "@/lib/og/template";
import { oklchToHex } from "../shared/oklch";

/*
 * The link-preview cards: the cases behind what a page's head and the platforms show. What a card
 * says and looks like is the golden suite's screenshots (tests/golden/og.spec.ts), and the e2e head
 * spec checks that the served image is one the platforms accept.
 */

const card = (changes: Partial<OgCard>): OgCard => ({
  key: "test",
  title: "A title",
  meta: "A line",
  ...changes,
});

test.describe("the build refuses what a card can't draw well", () => {
  test("draws the accents of Latin-1 and of latin-ext", async () => {
    // Perché is in the first font file; Łódź, Žižek and Çelik need the second
    await expect(
      renderOgPng(
        card({
          title: "Perché Łódź, Žižek & Çelik",
          meta: "ĄĘĆ čřš ğış",
        }),
      ),
    ).resolves.toBeInstanceOf(Buffer);
  });

  test("a character neither font has, which would be a box that says NO GLYPH", async () => {
    for (const title of ["日本語", "Rockets 🚀", "Привет"]) {
      await expect(renderOgPng(card({ title })), title).rejects.toThrow(
        /OG card "test" has ".*", which Lora and Google Sans don't have/,
      );
    }
  });

  // The card's cap and the frontmatter's limit are two numbers that are the same today (the
  // decision: no title needs a shorter one for its card). If the limit ever grows past the cap, a
  // post would pass the schema and getPosts() and then fail the deploy, in the card's endpoint.
  test("a title at the longest the frontmatter allows still gets its card", async () => {
    await expect(
      renderOgPng(card({ title: "x".repeat(TITLE_MAX) })),
    ).resolves.toBeInstanceOf(Buffer);
  });
});

/*
 * The card's colours (src/lib/og/template.ts) against the site's tokens. A moved token changes
 * every page's screenshot but not the cards', which are drawn from hex copies, so only this
 * notices the two drifting apart. The card is the night scene: its sky is the tokens of the 404's
 * night palette, and its title and TV are those of the light theme. The few colours only a card
 * has (the planet, the date) are in no token, so nothing here checks them.
 */

const tokens = readFileSync(
  join(import.meta.dirname, "../../src/styles/tokens.css"),
  "utf8",
);

/** Each name's `oklch(…)` in `css`, as the sRGB hex a browser paints for it */
function expectHexOfTokens(
  colors: Readonly<Record<string, string>>,
  css: string,
  where: string,
) {
  for (const [token, hex] of Object.entries(colors)) {
    const match = new RegExp(
      `${token}:\\s*oklch\\(([\\d.]+)%\\s+([\\d.]+)\\s+([\\d.]+)deg\\)`,
    ).exec(css);
    expect(match, `${token} in ${where}`).not.toBeNull();
    const [lightness = "", chroma = "", hue = ""] = match?.slice(1) ?? [];
    expect(hex, `${token} in ${where}`).toBe(
      oklchToHex(Number(lightness) / 100, Number(chroma), Number(hue)),
    );
  }
}

test("the card and the icons look like the site: every colour is the sRGB value of the token it is named after", () => {
  // The mark's colours (the TV, the cards' title and wordmark, the app icons) are the light theme's:
  // the first definition, on :root
  expectHexOfTokens(MARK_COLORS, tokens, "the light theme of tokens.css");

  const night = /html:root\[data-scene="night"\]\s*\{([^}]*)\}/.exec(
    tokens,
  )?.[1];
  expect(night, "the night scene in tokens.css").toBeDefined();
  expectHexOfTokens(NIGHT_COLORS, night ?? "", "the night scene of tokens.css");
});
