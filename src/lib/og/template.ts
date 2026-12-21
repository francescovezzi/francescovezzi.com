import { MARK_COLORS } from "@/lib/mark/colors";
import { tvImage } from "@/lib/mark/image";
import { MARK_AT_REST } from "@/lib/mark/svg";
import { node, type SatoriNode } from "@/lib/satori-tree";
import { SITE, SOCIAL_IMAGE } from "@/site";
import type { OgCard } from "./card";
import { FONT_FAMILIES, fontStack } from "./fonts";

/*
 * How a card looks (docs/spec.md §7), as the element tree Satori lays out. The card is a night
 * scene: stars, the rim of a planet, the TV mark peeking in at the top right, the wordmark and
 * the title. The golden images in `tests/golden/__screenshots__/og/` hold how it draws, and
 * docs/decisions.md ("The card's wordmark is the header's, and the layout is left alone") says
 * why no number below is bent to match another renderer.
 *
 * No domain text on a card, since every platform prints it. Every text node sets its
 * `lineHeight`: `normal` comes from the font's metrics and differs between Satori and a browser.
 * Letter-spacing is in px: Satori reads em differently from a browser.
 */

/** The even frame around a card's content, in px: its top and sides (its bottom is `TITLE_BAND`) */
const FRAME = 80;

/** The empty band along a card's bottom edge, in px: X prints the page's title over it */
const TITLE_BAND = 128;

/*
 * The colours, as hex: Satori doesn't read oklch(). Each is the sRGB value of the token in
 * src/styles/tokens.css named by its key, which tests/unit/link-preview-cards.spec.ts checks. The
 * title and the TV are in the mark's own colours (src/lib/mark/colors.ts), the light theme's; the
 * wordmark is the night scene's accent, as on the 404.
 */

/** The sky: the tokens of the 404's night scene (`html:root[data-scene="night"]`), the card's own palette */
export const NIGHT_COLORS = {
  "--bg": "#18182d",
  "--accent-ink": "#ed997b",
  "--star": "#dad0bb",
} as const;

/** What only a card has, in no token: the planet, and the date line (night `--muted`'s paler cousin) */
const PLANET = "#2a2a46";
const DATE = "#babbd4";

/** The longest title a card sets, in characters (code points): two lines at 80px in 1040px */
const CARD_TITLE_MAX = 42;

/**
 * Throws when a title is over the longest one a card sets. Measured at 80px in 1040px with
 * balanced wrapping: wide-letter titles of 40 to 43 characters stay on two lines, some of 45 or 46
 * break to three, so 42 keeps a margin for kerning and renderer differences.
 */
function checkTitle({ key, title }: Pick<OgCard, "key" | "title">) {
  const length = [...title].length;
  if (length > CARD_TITLE_MAX) {
    throw new Error(
      `OG title for "${key}" is ${length} characters; max ${CARD_TITLE_MAX}. Shorten it`,
    );
  }
}

const SERIF = fontStack(FONT_FAMILIES.serif);
const SANS = fontStack(FONT_FAMILIES.sans);
// The wordmark's letters are all latin: no latin-ext file, so no stack
const BRAND = FONT_FAMILIES.brand;

/** The stars: `[left, top, size]` in px. The same on every card; nothing depends on the title. */
const STARS = [
  [120, 40, 4],
  [360, 30, 3],
  [560, 64, 5],
  [700, 22, 3],
  [820, 120, 4],
  [640, 190, 3],
  [300, 210, 4],
  [480, 260, 3],
  [60, 300, 3],
  [900, 330, 4],
  [1130, 380, 3],
  [720, 420, 3],
  [200, 560, 4],
  [620, 590, 3],
  [1040, 560, 5],
] as const;

const star = ([left, top, size]: (typeof STARS)[number]) =>
  node({
    position: "absolute",
    left,
    top,
    width: size,
    height: size,
    borderRadius: size / 2,
    background: NIGHT_COLORS["--star"],
  });

/**
 * The planet: one box, so its 3px clay rim is a border inside the 2200px box. The root clips it to
 * an arc whose top is at x 600, y 548, in the band X's overlay may cover: nothing is lost.
 */
const planet = () =>
  node({
    position: "absolute",
    left: -500,
    top: 548,
    width: 2200,
    height: 2200,
    boxSizing: "border-box",
    borderRadius: 1100,
    border: `3px solid ${MARK_COLORS["--accent"]}`,
    background: PLANET,
  });

/**
 * The TV mark (src/lib/mark/tv.ts) drawn 300px, at its own lean, then turned +14° with its box, so
 * it leans into the card. It is an image of the mark's shapes, and the same ones the page's TV has.
 */
const tv = () =>
  node(
    {
      position: "absolute",
      right: -36,
      top: -28,
      width: 300,
      height: 300,
      transform: "rotate(14deg)",
    },
    tvImage(300, MARK_AT_REST),
  );

/** The wordmark: the header's, "FrancescoVezzi" in Nunito 800 and the accent (the night's, on this ground) */
const brand = () =>
  node(
    {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      position: "relative",
    },
    node(
      {
        fontFamily: BRAND,
        fontWeight: 800,
        fontSize: 44,
        lineHeight: "80px",
        letterSpacing: -0.44,
        color: NIGHT_COLORS["--accent-ink"],
        whiteSpace: "nowrap",
      },
      // One word, as in the header
      `${SITE.givenName}${SITE.familyName}`,
    ),
  );

/** The card as the element tree Satori lays out in 1200×630 */
export function cardTree(card: OgCard): SatoriNode {
  checkTitle(card);
  const body = node(
    { display: "flex", flexDirection: "column", gap: 24, position: "relative" },
    [
      node(
        {
          fontFamily: SERIF,
          fontWeight: 500,
          fontSize: 80,
          lineHeight: 1.1,
          letterSpacing: -1.6,
          maxWidth: 1040,
          textWrap: "balance",
        },
        card.title,
      ),
      ...(card.meta === undefined
        ? []
        : [
            node(
              {
                fontFamily: SANS,
                fontWeight: 400,
                fontSize: 32,
                lineHeight: 1.2,
                color: DATE,
              },
              card.meta,
            ),
          ]),
    ],
  );
  return node(
    {
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      // The least space between the wordmark and the title, which `space-between` otherwise sets
      gap: 48,
      position: "relative",
      overflow: "hidden",
      // Satori sizes a box like CSS does by default, padding outside it: without this the card
      // would be bigger than the image, and its right and bottom edges would be cut off
      boxSizing: "border-box",
      width: SOCIAL_IMAGE.width,
      height: SOCIAL_IMAGE.height,
      padding: `${FRAME}px ${FRAME}px ${TITLE_BAND}px ${FRAME}px`,
      background: NIGHT_COLORS["--bg"],
      color: MARK_COLORS["--bg"],
    },
    // The sky and the TV first, so the wordmark and the title paint over them
    [...STARS.map(star), planet(), tv(), brand(), body],
  );
}
