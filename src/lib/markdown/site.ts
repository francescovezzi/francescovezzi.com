import {
  satteriHeadingIdsPlugin,
  type SatteriProcessorOptions,
} from "@astrojs/markdown-satteri";
import { postSyntax } from "./blocks";
import { features } from "./features";
import { siteChrome } from "./site-chrome";

/**
 * The site's Markdown pipeline (docs/spec.md §4), for `satteri()` in astro.config.ts. The guard
 * comes first; the headings get their ids before the site chrome links to them.
 */
export const siteMarkdown = {
  features,
  mdastPlugins: postSyntax,
  hastPlugins: [satteriHeadingIdsPlugin(), siteChrome],
} satisfies SatteriProcessorOptions;
