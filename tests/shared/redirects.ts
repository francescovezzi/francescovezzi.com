import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The rules of public/_redirects, one `<from> <to> 301` per line. Read here on its own, not with
 * the build's parser, so a rule that parser dropped would still be checked. The build refuses a
 * line that isn't a rule.
 */
export function readRedirects(): { from: string; to: string }[] {
  const text = readFileSync(
    join(import.meta.dirname, "../../public/_redirects"),
    "utf8",
  );
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((line) => {
      const [from = "", to = ""] = line.split(/\s+/);
      return { from, to };
    });
}
