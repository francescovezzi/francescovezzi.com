import satori from "satori";
import sharp from "sharp";
import { fontsourceWoff } from "@/lib/satori-tree";
import { SOCIAL_IMAGE, SOCIAL_IMAGE_MAX_BYTES } from "@/site";
import type { OgCard } from "./card";
import { PNG_OPTIONS, SUBSETS, WEIGHTS } from "./engine";
import { cardTree } from "./template";

/*
 * Draws a card (docs/spec.md §7): Satori lays the element tree out as an SVG with the text as
 * paths, and sharp rasterises it. No browser, nothing shipped to visitors. Node only.
 */

/** Each weight engine.ts lists, in each of the subsets (`SUBSETS`) it needs */
async function readFonts() {
  return Promise.all(
    WEIGHTS.flatMap(({ family, weight, package: dir, subsets }) =>
      SUBSETS.filter(({ subset }) => subsets?.includes(subset) ?? true).map(
        async ({ subset, name }) => ({
          name: name(family),
          weight,
          style: "normal" as const,
          data: await fontsourceWoff(dir, subset, weight),
        }),
      ),
    ),
  );
}

type Fonts = Awaited<ReturnType<typeof readFonts>>;

/** Read once per process; a failed read is tried again on the next card */
let fonts: Promise<Fonts> | undefined;
function loadFonts(): Promise<Fonts> {
  return (fonts ??= readFonts().catch((error: unknown) => {
    fonts = undefined;
    throw error;
  }));
}

/** The card as a 1200×630 PNG. Throws when the result isn't one, or is too large to share. */
export async function renderOgPng(card: OgCard): Promise<Buffer> {
  const { width, height } = SOCIAL_IMAGE;
  const svg = await satori(cardTree(card), {
    width,
    height,
    fonts: await loadFonts(),
    // Satori skips a style whose value it can't parse, and draws on: a typo in the template
    // would ship as a card that is quietly wrong
    onStyleError: (error) => {
      throw new Error(`OG card "${card.key}": ${error.message}`);
    },
    // Asked for a character none of the fonts has, which would be drawn as a "NO GLYPH" box.
    // getPosts() refuses such a title first, from the fonts' character ranges; this is the last
    // check, for a character a range lists and its file lacks
    loadAdditionalAsset: (_language, segment) => {
      throw new Error(
        `OG card "${card.key}" has "${segment}", which Lora and Google Sans don't have: the card can't draw it`,
      );
    },
  });
  const { data: png, info } = await sharp(Buffer.from(svg))
    .png(PNG_OPTIONS)
    .toBuffer({ resolveWithObject: true });

  if (info.width !== width || info.height !== height) {
    throw new Error(
      `OG card "${card.key}" is ${info.width}×${info.height}: social images are ${width}×${height}`,
    );
  }
  if (png.length > SOCIAL_IMAGE_MAX_BYTES) {
    throw new Error(
      `OG card "${card.key}" is ${png.length} bytes, over the ${SOCIAL_IMAGE_MAX_BYTES} that WhatsApp shows`,
    );
  }
  return png;
}
