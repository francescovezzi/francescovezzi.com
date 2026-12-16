/*
 * The names the link-preview card's fonts go by. The template sets text in them (template.ts) and
 * engine.ts loads a file for each. No imports: the post rules and the cards' addresses read these
 * names without pulling in the card's drawing.
 */

/** The families the card is set in: the site's own, from Fontsource */
export const FONT_FAMILIES = {
  serif: "Lora",
  sans: "Google Sans",
  brand: "Nunito",
} as const;

/**
 * Satori takes one font per family name and weight, and falls back from one family to the next in
 * a stack, never within one. So each family's latin-ext file is a family of its own.
 */
export const extFamily = (family: string) => `${family} Ext`;

/** A family and its latin-ext family, as a `fontFamily` stack: "Lora, Lora Ext" */
export const fontStack = (family: string) => `${family}, ${extFamily(family)}`;
