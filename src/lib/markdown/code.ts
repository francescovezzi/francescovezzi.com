import type { HastVisitorContext } from "satteri";
import { isElement, type Element } from "./hast";

/** A code fence's options after the language: none, or a title, as in ```py title="gae.py" */
const OPTIONS = /^(?:title="(?<title>[^"]+)")?$/;

function parseOptions(meta: string | null | undefined) {
  return OPTIONS.exec(meta?.trim() ?? "");
}

/** Whether a code fence's options are ones the design covers (docs/spec.md §4) */
export function isDesignedCodeMeta(meta: string | null | undefined): boolean {
  return parseOptions(meta) !== null;
}

/** The title in a code fence's options, if it has one */
function codeTitle(meta: string | null | undefined): string | undefined {
  return parseOptions(meta)?.groups?.title;
}

/** The options after a code fence's language, which Sätteri keeps on the code element */
function codeMeta(code: Element): string | undefined {
  const { data } = code;
  return data && "meta" in data && typeof data.meta === "string"
    ? data.meta
    : undefined;
}

/** The code element of a `pre`, with its fence title and its source; undefined if it holds no code */
export function codeBlock(
  pre: Element,
  ctx: HastVisitorContext,
): { code: Element; title: string | undefined; source: string } | undefined {
  const code = pre.children.find((child) => isElement(child, "code"));
  if (!code) return undefined;
  return {
    code,
    title: codeTitle(codeMeta(code)),
    // Without the line break the HTML step adds after the last line
    source: ctx.textContent(code).replace(/\n$/, ""),
  };
}
