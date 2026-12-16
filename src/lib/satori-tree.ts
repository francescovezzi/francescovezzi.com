import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

/*
 * The elements Satori lays out: plain objects, the shape React elements have. Satori reads a
 * subset of CSS from `style`. The link-preview cards (og/template.ts) and the TV mark's image
 * (mark/image.ts) are written in them, and the cards are set in the font files below. It sits
 * above both, so neither depends on the other for it.
 */

/**
 * A Fontsource font file, as Satori reads it: `.woff`, not `.woff2` (Satori's WOFF2 support varies
 * by version). Resolved from the project's package.json, wherever the build runs.
 */
export function fontsourceWoff(
  dir: string,
  subset: string,
  weight: number,
): Promise<Buffer> {
  const require = createRequire(join(process.cwd(), "package.json"));
  return readFile(
    require.resolve(
      `@fontsource/${dir}/files/${dir}-${subset}-${weight}-normal.woff`,
    ),
  );
}

type Style = Record<string, string | number>;

export interface SatoriNode {
  type: "div" | "img";
  props: {
    style: Style;
    children?: string | SatoriNode | SatoriNode[];
    /** An image's address: a data URI, which Satori reads without a request */
    src?: string;
    width?: number;
    height?: number;
  };
}

export const node = (
  style: Style,
  children?: string | SatoriNode | SatoriNode[],
): SatoriNode => ({
  type: "div",
  props: children === undefined ? { style } : { style, children },
});
