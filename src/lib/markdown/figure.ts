import { existsSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ContainerDirective } from "satteri";

/*
 * `:::figure{src="…" alt="…"}`, its caption and what the build refuses about it (docs/spec.md §4).
 * The guard asks `figureProblem`; the markup builders (blocks.ts) read the block with `figureParts`.
 */

/** What a `:::figure` block says */
export interface FigureParts {
  /** The image's path, relative to the post */
  src: string;
  /** The alt text on one line, or `undefined` when the block has none; `""` is a decorative figure */
  alt: string | undefined;
  /** The caption: the block's one paragraph, when it has one */
  caption: Paragraph | undefined;
}

type Paragraph = Extract<
  ContainerDirective["children"][number],
  { type: "paragraph" }
>;

/** The block's image, alt text and caption. A long alt may run over several lines in the source */
export function figureParts(node: ContainerDirective): FigureParts {
  const { src, alt } = node.attributes ?? {};
  const [first] = node.children;
  return {
    src: src?.trim() ?? "",
    alt: typeof alt === "string" ? oneLine(alt) : undefined,
    caption: first?.type === "paragraph" ? first : undefined,
  };
}

/**
 * What is wrong with a `:::figure` block, as the author should read it, or `undefined` when it is
 * fine. `fileURL` is the post's file: with it, the image has to exist next to the post; the feed
 * renders the Markdown without one, after the site's build has checked it.
 */
export function figureProblem(
  node: ContainerDirective,
  fileURL: URL | undefined,
): string | undefined {
  const [first, ...rest] = node.children;
  const unknown = Object.keys(node.attributes ?? {}).filter(
    (name) => name !== "src" && name !== "alt",
  );
  if (unknown.length > 0) {
    return `\`:::figure\` takes the attributes src and alt and no others, but has ${unknown.map((name) => `\`${name}\``).join(", ")}. A double quote inside alt ends it early: use a single quote or a curly one instead`;
  }
  if (rest.length > 0 || (first && first.type !== "paragraph")) {
    return "`:::figure` holds its caption, one paragraph, and nothing else";
  }

  const { src, alt, caption } = figureParts(node);
  const sourceProblem = srcProblem(src, fileURL);
  if (sourceProblem) return sourceProblem;

  if (alt === undefined) {
    return '`:::figure` needs alt="…": what the image shows, or alt="" when the caption says it all';
  }
  if (alt === "" && caption === undefined) {
    return `A figure with alt "" needs a caption: without alt text, the caption is what describes it`;
  }
  return undefined;
}

/**
 * What is wrong with a figure's `src`, which is a file in the repository, relative to the post.
 * Whether it is an image the build takes (its folder, its format) is not asked here: the glob in
 * src/lib/figure-images.ts is the one that knows, and the post rules refuse what it doesn't list.
 */
function srcProblem(src: string, fileURL: URL | undefined): string | undefined {
  if (src === "") {
    return '`:::figure` needs src="…": the path of its image, relative to the post, as in ../../assets/posts/<slug>/jump.png. Keep the {attributes} on the line of `:::figure`: only inside a value, as a long alt, may the text run over lines';
  }
  if (!/^\.{1,2}\//.test(src)) {
    return `a figure's src is a file in the repository, written relative to the post (../../assets/posts/<slug>/jump.png), not ${src}`;
  }
  // Lowercase, like a post's slug. Anything an address escapes (a space, an accent, a "%") would
  // make the page, the feed and the file's own name disagree about the file, and the glob that
  // finds the image takes lowercase extensions only
  if (!/^[a-z0-9_./-]+$/.test(src)) {
    return `a figure's file name has lowercase letters, digits, "-", "_" and "." only: ${src} has another character. Rename the file and write its new path`;
  }
  if (fileURL) {
    const file = resolve(dirname(fileURLToPath(fileURL)), src);
    if (!existsSync(file)) {
      return `the figure's image ${src} doesn't exist: there is no file at ${relative(process.cwd(), file)}`;
    }
  }
  return undefined;
}

/** Runs of white space, a line break included, are one space */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
