import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "astro/zod";
import type { TagList } from "@/lib/content/tags";
import { TAGS_FILE } from "@/site";

const shape = z.record(z.string(), z.string());

/**
 * The list of tags posts may use. Read on every call, because `pnpm dev` loads the posts afresh
 * on every request: an added tag works without a restart. What the entries are is checked with
 * the other post rules (content/rules.ts). It is the one list: the live site and the golden
 * suite's frozen posts both read it.
 */
export function readTags(): TagList {
  try {
    return shape.parse(
      JSON.parse(readFileSync(join(process.cwd(), TAGS_FILE), "utf8")),
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${TAGS_FILE} can't be read: it must be one JSON object from a tag's slug to its label ("web": "Web"). ${reason}`,
      { cause: error },
    );
  }
}
