import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { Position } from "satteri";

/**
 * A build error about a post's Markdown. It points at the file, line and column, and at the
 * rules for posts.
 */
export function markdownError(
  fileURL: URL | undefined,
  position: Position | undefined,
  problem: string,
): Error {
  const file = fileURL && relative(process.cwd(), fileURLToPath(fileURL));
  const where = [file, position?.start.line, position?.start.column]
    .filter((part) => part !== undefined)
    .join(":");
  return new Error(
    `${where && `${where}: `}${problem}. See .claude/rules/content.md for what posts can use.`,
  );
}
