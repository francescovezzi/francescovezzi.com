/*
 * © Francesco Vezzi, all rights reserved. The drawing of the TV mark in this file is not covered by
 * the repository's MIT licence (see "License" in the README): replace it with your own mark.
 */

/*
 * The TV mark, drawn once (docs/spec.md §5, §7): a clay set with two antennas and "fv" in it. This
 * file is the only place its shapes are written down. Everything that shows it is made from it:
 *
 *   - the footer's sign-off and the 404's TV (TvMark.astro);
 *   - the link-preview cards (src/lib/og/template.ts) and the app icons (src/lib/mark/icons.ts).
 *
 * svg.ts writes the shapes out as SVG. Nothing else knows a number.
 *
 * Every number is in the mark's own square, `size` units on a side, y down. A drawing scales the
 * square to the size it needs and never changes a number. Colour is each drawing's own: the page's
 * tokens (`--mark`, `--mark-ink`), or the hex of them (colors.ts) for a drawing that can't read CSS.
 */

export const TV = {
  /** The side of the square the mark is drawn in */
  size: 160,

  /** The point the set leans about, 60% down its centre. The antennas lean about their own feet. */
  pivot: { x: 80, y: 96 },

  /** How far the set leans at rest, in degrees: in the icons, the cards and the footer. The 404's TV stands upright. */
  lean: -9,

  /** The two antennas: a rod ending in a ball, one leaning left and one right of the vertical */
  antenna: {
    /** Where a rod meets the set, and the point it turns about */
    foot: { x: 80, y: 50 },
    width: 6,
    length: 42,
    /** How far each rod leans out of the vertical at rest, in degrees */
    spread: 30,
    /** The radius of the ball on its end */
    ball: 8,
  },

  body: { x: 12, y: 44, width: 136, height: 112, radius: 46 },

  /**
   * The letters "fv" in the body, as an outline: the `d` of one SVG path in the mark's own square,
   * so no drawing of the mark needs a font. It is Nunito 800 at 80 units, spaced -0.02em, centred
   * on the body and lifted 0.06em so it looks centred, laid out once by Satori and kept exactly as
   * Satori wrote it (a trailing space included). To change the letters, lay them out again and
   * replace it.
   */
  lettersPath:
    "M58.8 121.7L58.8 121.7Q55.8 121.7 54.2 120.1Q52.7 118.5 52.7 115.6L52.7 115.6L52.7 90.8L49.8 90.8Q47.6 90.8 46.3 89.6Q45.1 88.4 45.1 86.3L45.1 86.3Q45.1 84 46.3 82.9Q47.6 81.7 49.8 81.7L49.8 81.7L52.7 81.7Q52.8 73.7 57 69.6L57 69.6Q61.2 65.4 69.6 64.5L69.6 64.5L72.1 64.3Q74.2 64.1 75.4 64.9Q76.7 65.7 77.1 67Q77.5 68.3 77.2 69.6Q77 70.9 76.2 71.9Q75.3 72.9 73.9 73L73.9 73L72.8 73.1Q68.4 73.4 66.6 75.1Q64.8 76.8 64.8 80.4L64.8 80.4L64.8 81.7L70.4 81.7Q72.8 81.7 74 82.9Q75.2 84 75.2 86.3L75.2 86.3Q75.2 88.4 74 89.6Q72.8 90.8 70.4 90.8L70.4 90.8L64.8 90.8L64.8 115.6Q64.8 121.7 58.8 121.7ZM94.3 121.7L94.3 121.7Q92 121.7 90.2 120.5Q88.4 119.2 87.4 116.8L87.4 116.8L75.3 88.9Q74.4 86.8 74.7 85Q74.9 83.2 76.4 82.2Q77.9 81.1 80.5 81.1L80.5 81.1Q82.7 81.1 84 82.1Q85.4 83.1 86.4 85.9L86.4 85.9L94.6 106.7L103.2 85.8Q104.3 83.1 105.6 82.1Q107 81.1 109.4 81.1L109.4 81.1Q111.5 81.1 112.7 82.2Q114 83.2 114.2 85Q114.5 86.8 113.6 88.8L113.6 88.8L101.2 116.8Q100.2 119.3 98.5 120.5Q96.8 121.7 94.3 121.7Z ",
} as const;
