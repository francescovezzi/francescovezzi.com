/*
 * The mark's colours as sRGB hex, for a drawing that can't read the page's tokens: the link-preview
 * cards and the app icons. Each is the light theme's value of the token named by its key
 * (src/styles/tokens.css), and tests/unit/link-preview-cards.spec.ts holds them to it, so a token
 * that moves can't leave the cards and the icons in the old colour.
 */
export const MARK_COLORS = {
  /** The set: `--mark`, which is `--accent` in the light theme */
  "--accent": "#b25b42",
  /** The letters on it */
  "--mark-ink": "#fbfaf8",
  /** The page the mark stands on: the ground of an icon that has one */
  "--bg": "#fbfaf8",
} as const;
