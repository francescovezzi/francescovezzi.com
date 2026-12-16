import { readFileSync } from "node:fs";
import { htmlToHast } from "satteri";
import { h, isElement, type Element } from "./hast";

/** src/assets/icons/, which the components import from too */
const ICONS_DIR = new URL("../../assets/icons/", import.meta.url);

type IconName = "check" | "copy" | "link";

const svgs = new Map<IconName, Element>();

/**
 * An icon from src/assets/icons/, marked up the way Astro's SVG components render one: the
 * file's own attributes, then a class and a size, hidden from assistive technology.
 */
export function icon(name: IconName, className: string, size: number): Element {
  // A fresh copy each time, so no node is shared between two places in the document
  const { properties, children } = copy(svgs.get(name) ?? load(name));
  return h(
    "svg",
    {
      ...properties,
      className: [className],
      width: size,
      height: size,
      ariaHidden: "true",
    },
    children,
  );
}

function load(name: IconName): Element {
  const file = new URL(`${name}.svg`, ICONS_DIR);
  const root = htmlToHast(readFileSync(file, "utf8"), { fragment: true });
  const svg =
    root.type === "root"
      ? root.children.find((node): node is Element => isElement(node, "svg"))
      : undefined;
  if (!svg) throw new Error(`${file.pathname} has no <svg> element`);

  // Cached as a plain copy, so the parsed document isn't kept alive and nothing can change it
  const detached = copy(svg);
  svgs.set(name, detached);
  return detached;
}

/** A plain copy of an element and its child elements, detached from the parsed document. Inline SVG needs no xmlns. */
function copy(element: Element): Element {
  return h(
    element.tagName,
    Object.fromEntries(
      Object.entries(element.properties).filter(
        ([key]) => !key.endsWith("xmlns"),
      ),
    ),
    element.children.flatMap((child) =>
      child.type === "element" ? [copy(child)] : [],
    ),
  );
}
