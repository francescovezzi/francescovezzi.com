import { MARK_COLORS } from "./colors";
import { TV } from "./tv";

/*
 * The TV mark (tv.ts) as SVG markup: the one place its shapes are written out. The footer's and the
 * 404's TV put these groups in their own <svg> (TvMark.astro); the link-preview cards and the app
 * icons use the whole document (`tvSvg`), as an image. Build-time, and every number is tv.ts's.
 */

/** The hex colours of a drawing that can't read the page's tokens: the set, and the letters on it */
interface TvColors {
  mark: string;
  ink: string;
}

export interface TvOptions {
  /** Fills the shapes with these; left out, the page's CSS colours them (TvMark.astro) */
  colors?: TvColors;
  /** How far the set leans at rest, in degrees; the mark's own is `TV.lean` */
  lean?: number;
}

/** The mark as the cards and the icons draw it: in its own colours (colors.ts), leaning as it does at rest */
export const MARK_AT_REST: TvOptions = {
  colors: { mark: MARK_COLORS["--accent"], ink: MARK_COLORS["--mark-ink"] },
  lean: TV.lean,
};

const attribute = (name: string, value: string | number | undefined) =>
  value === undefined ? "" : ` ${name}="${value}"`;

/**
 * The mark's shapes, in its own square: the set leans `lean` degrees about its pivot, and each
 * antenna is drawn about its own foot, leaning `spread` degrees out of the vertical.
 */
export function tvGroups({ colors, lean = 0 }: TvOptions = {}): string {
  const { antenna, body, pivot } = TV;
  const fill = attribute("fill", colors?.mark);

  const antennaGroup = (spread: number) =>
    `<g transform="translate(${antenna.foot.x} ${antenna.foot.y}) rotate(${spread})">` +
    `<rect x="${-antenna.width / 2}" y="${-antenna.length}" width="${antenna.width}" height="${antenna.length}" rx="${antenna.width / 2}"/>` +
    `<circle cx="0" cy="${-antenna.length}" r="${antenna.ball}"/>` +
    `</g>`;

  return (
    `<g transform="translate(${pivot.x} ${pivot.y}) rotate(${lean}) translate(${-pivot.x} ${-pivot.y})"${fill}>` +
    antennaGroup(-antenna.spread) +
    antennaGroup(antenna.spread) +
    `<rect x="${body.x}" y="${body.y}" width="${body.width}" height="${body.height}" rx="${body.radius}"/>` +
    `<path class="ink"${attribute("fill", colors?.ink)} d="${TV.lettersPath}"/>` +
    `</g>`
  );
}

/** The mark as a document, `size` px on a side, for a drawing that takes an image (the cards, the icons) */
export function tvSvg(size: number, options: TvOptions = {}): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TV.size} ${TV.size}" width="${size}" height="${size}">` +
    tvGroups(options) +
    `</svg>`
  );
}
