import type { HastNode } from "satteri";

/** An HTML element in Sätteri's HTML tree (hast) */
export type Element = Extract<HastNode, { type: "element" }>;
type Properties = Element["properties"];
type Child = Element["children"][number];

/** A new element, for a plugin to insert */
export function h(
  tagName: string,
  properties: Properties,
  children: Child[] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

/** A new text node */
export function text(value: string): Child {
  return { type: "text", value };
}

export function isElement(node: HastNode, tagName: string): node is Element {
  return node.type === "element" && node.tagName === tagName;
}
