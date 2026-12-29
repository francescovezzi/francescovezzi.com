import type { ImageMetadata } from "astro";
import { posix } from "node:path";
import type { Post } from "@/lib/posts";

/*
 * The image files behind a post's figures (docs/spec.md §4). The page doesn't need this: Astro
 * finds a Markdown image by its path and processes it. The feed and the post rules do, because
 * they work on the Markdown itself, and a path is a string until Vite has imported the file.
 */

type Image = { default: ImageMetadata };

/**
 * The one definition of a figure's image: a JPEG, PNG, WebP or AVIF file in the posts' figures
 * folder, `src/assets/posts/<slug>/`, or in the fixture site's own, which the golden build reads
 * (docs/testing.md). Vite wants a literal, so this is also where a folder or a format is added.
 * What the glob doesn't list is no figure image, and the post rules refuse it (content/rules.ts).
 * The live build imports the fixture site's pictures too, and drops them: no live page uses one
 * (src/lib/unused-pictures.ts).
 */
const files = import.meta.glob<Image>(
  "/{src,tests/golden/site}/assets/posts/**/*.{jpg,jpeg,png,webp,avif}",
);

/**
 * The images the figures of a post name, by the path the Markdown gives each (relative to the
 * post): `undefined` for a path that is no figure image.
 */
export async function figureImages(
  post: Pick<Post, "id" | "filePath" | "rendered">,
): Promise<Map<string, ImageMetadata | undefined>> {
  const { filePath } = post;
  if (filePath === undefined) {
    throw new Error(`${post.id} has no file`);
  }
  const paths: unknown = post.rendered?.metadata?.["imagePaths"];
  const sources = Array.isArray(paths)
    ? paths.filter((path): path is string => typeof path === "string")
    : [];

  const images = new Map<string, ImageMetadata | undefined>();
  for (const src of sources) {
    // Vite names a file by its path from the project's root, with a slash in front
    const load = files[`/${posix.join(posix.dirname(filePath), src)}`];
    images.set(src, load && (await load()).default);
  }
  return images;
}
