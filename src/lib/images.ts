import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import portrait from "@/assets/portrait.jpg";
import { absoluteUrl } from "@/lib/seo";
import { COVER_CROPS, PORTRAIT_IMAGE } from "@/site";

/*
 * The images that structured data points at (docs/spec.md §7): JPEGs at absolute addresses, cut
 * by Astro's image service at build time. Pages use them; nothing here is shown to a visitor.
 */

async function crop(
  src: ImageMetadata,
  { width, height }: { width: number; height: number },
): Promise<string> {
  const image = await getImage({
    src,
    width,
    height,
    fit: "cover",
    format: "jpg",
  });
  return absoluteUrl(image.src);
}

/** The absolute URL of the author's portrait for the Person */
export function portraitUrl(): Promise<string> {
  return crop(portrait, PORTRAIT_IMAGE);
}

/** The absolute URLs of a cover's crops: 16:9, 4:3, 1:1 */
export function coverCropUrls(cover: ImageMetadata): Promise<string[]> {
  return Promise.all(COVER_CROPS.map((size) => crop(cover, size)));
}
