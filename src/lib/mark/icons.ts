import sharp from "sharp";
import { MARK_COLORS } from "./colors";
import { MARK_AT_REST, tvSvg } from "./svg";
import { TV } from "./tv";

/*
 * The app icons, drawn from the mark (tv.ts) when the site is built: the SVG favicon, the PNGs the
 * head and the manifest name, and the ICO a crawler asks for without reading the head. Nothing in
 * public/ is a copy of the mark, so a change to tv.ts reaches every icon with the next build. The
 * endpoints that serve them are src/pages/favicon.svg.ts, favicon.ico.ts and assets/[icon].png.ts.
 * Node only.
 */

/**
 * The PNGs, by file name (served at /assets/<name>.png), with the side of each in px. A tile
 * stands on the page's ground, with a margin: the icons a platform shows on a surface of its own
 * (iOS fills what is transparent with black, and rounds the corners). The rest are the mark alone
 * on transparent, filling its square: tabs and the 192px icon.
 */
export const ICONS = {
  "favicon-32": { size: 32, tile: false },
  "favicon-48": { size: 48, tile: false },
  "icon-192": { size: 192, tile: false },
  "apple-touch-icon": { size: 180, tile: true },
  "icon-512": { size: 512, tile: true },
} as const;

export type IconName = keyof typeof ICONS;

export const ICON_NAMES = Object.keys(ICONS) as IconName[];

/** The images /favicon.ico holds: Google Search needs a multiple of 48px, a tab the 32px */
const ICO_ICONS = ["favicon-32", "favicon-48"] as const satisfies IconName[];

/** A tile's margin on each side, as a share of its side */
const TILE_MARGIN = 0.11;

/** The mark in its own colours, leaning as it does at rest */
const drawing = (size: number) => tvSvg(size, MARK_AT_REST);

/** The favicon as SVG: the mark alone, at any size */
export const faviconSvg = () => drawing(TV.size);

/** An icon as a PNG */
export async function renderIcon(name: IconName): Promise<Buffer> {
  const { size, tile } = ICONS[name];
  if (!tile) {
    return sharp(Buffer.from(drawing(size)))
      .png({ compressionLevel: 9 })
      .toBuffer();
  }
  const margin = Math.round(size * TILE_MARGIN);
  const mark = await sharp(Buffer.from(drawing(size - 2 * margin)))
    .png()
    .toBuffer();
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 3,
      background: MARK_COLORS["--bg"],
    },
  })
    .composite([{ input: mark, left: margin, top: margin }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/**
 * /favicon.ico: an ICO container (a 6-byte header, a 16-byte entry per image, then the images) of
 * PNGs, which every browser that reads an ICO can open.
 */
export async function renderIco(): Promise<Buffer> {
  const images = await Promise.all(
    ICO_ICONS.map(async (name) => ({
      side: ICONS[name].size,
      data: await renderIcon(name),
    })),
  );
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2); // an icon, not a cursor
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ side, data }, index) => {
    const entry = 6 + 16 * index;
    header[entry] = side; // width and height in px (0 would mean 256)
    header[entry + 1] = side;
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}
