import type { SatoriNode } from "@/lib/satori-tree";
import { tvSvg, type TvOptions } from "./svg";

/*
 * The TV mark (svg.ts) as an element Satori lays out, for the link-preview cards: an image of the
 * mark, `size` px square, at the top left of its box (the caller places and turns the box). The
 * image is a data URI, so Satori reads it without a request, and it carries the same shapes the
 * page's TV does.
 */
export function tvImage(size: number, options: TvOptions): SatoriNode {
  const svg = Buffer.from(tvSvg(size, options)).toString("base64");
  return {
    type: "img",
    props: {
      src: `data:image/svg+xml;base64,${svg}`,
      width: size,
      height: size,
      style: {
        position: "absolute",
        left: 0,
        top: 0,
        width: size,
        height: size,
      },
    },
  };
}
