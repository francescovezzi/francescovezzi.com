import { readdirSync, readFileSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

/*
 * Takes the pictures no page uses out of the site just built. Astro copies every image a module
 * imports into dist/_astro/, and deletes that original only when it has made the smaller copies a
 * page asks for. A picture nothing shows (a draft's figure or cover, one a deleted post left in
 * src/assets/posts/) would stay whole, unlisted but at a public address, and a file over
 * Cloudflare's 25 MiB limit would fail the deploy. A picture is used when its name is in a page,
 * the feed, a stylesheet or a script. Imported by astro.config.ts, so it uses relative imports.
 */

const PICTURE = /\.(avif|gif|jpe?g|png|webp)$/;
const TEXT = /\.(html|xml|css|js|json|webmanifest|txt)$/;

/** The pictures in a built site's `_astro/` folder that nothing in the site names, relative to it */
function unusedPictures(dist: string): string[] {
  const files = readdirSync(dist, { recursive: true, encoding: "utf8" });
  const text = files
    .filter((file) => TEXT.test(file))
    .map((file) => readFileSync(join(dist, file), "utf8"))
    .join("\n");
  return files.filter(
    (file) =>
      file.startsWith("_astro/") &&
      PICTURE.test(file) &&
      !text.includes(basename(file)),
  );
}

export function dropUnusedPictures(): AstroIntegration {
  return {
    name: "drop-unused-pictures",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const unused = unusedPictures(dist);
        for (const file of unused) {
          rmSync(join(dist, file));
          logger.debug(`${file} is used by no page: left out of the site`);
        }
        // A picture wrongly counted as unused would ship as a broken image: leave a trace
        if (unused.length > 0) {
          logger.info(`left out ${unused.length} pictures no page uses`);
        }
      },
    },
  };
}
