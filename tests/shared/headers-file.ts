import { readFileSync } from "node:fs";
import { join } from "node:path";

/*
 * public/_headers, parsed. The build and live tests take the headers they expect from it, so a
 * header is changed in one place. What stays written by hand is tests/content/headers.spec.ts:
 * the invariants the file must keep.
 */

export interface HeadersRule {
  /** The path pattern the rule matches, as written */
  path: string;
  /** The headers it sets, by lower-case name */
  set: Record<string, string>;
  /** The headers it detaches with `! Name` before setting its own, lower case */
  detach: string[];
}

const HEADERS_FILE = join(import.meta.dirname, "../../public/_headers");

/** The rules of a `_headers` file: a path at the start of a line, then its indented headers */
function parseHeaders(text: string): HeadersRule[] {
  const rules: HeadersRule[] = [];
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const at = `public/_headers line ${index + 1}`;

    if (!/^\s/.test(raw)) {
      rules.push({ path: line, set: {}, detach: [] });
      continue;
    }
    const rule = rules.at(-1);
    if (!rule) throw new Error(`${at}: a header comes before any path`);
    if (line.startsWith("!")) {
      rule.detach.push(line.slice(1).trim().toLowerCase());
      continue;
    }
    const colon = line.indexOf(":");
    if (colon < 1) throw new Error(`${at}: write "Name: value", not "${line}"`);
    const name = line.slice(0, colon).trim().toLowerCase();
    if (name in rule.set) {
      throw new Error(`${at}: ${name} is set twice in the ${rule.path} rule`);
    }
    rule.set[name] = line.slice(colon + 1).trim();
  }
  return rules;
}

export function readHeaderRules(): HeadersRule[] {
  return parseHeaders(readFileSync(HEADERS_FILE, "utf8"));
}
