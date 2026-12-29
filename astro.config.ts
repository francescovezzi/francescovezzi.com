import { defineConfig } from "astro/config";
import { satteri } from "@astrojs/markdown-satteri";
import { siteMarkdown } from "./src/lib/markdown/site";
import { redirectsCheck } from "./src/lib/redirects-integration";
import { sitemapWithLastmod } from "./src/lib/sitemap";
import { dropUnusedPictures } from "./src/lib/unused-pictures";
import { SITE } from "./src/site";

// The golden build reads the frozen fixture posts from SITE_CONTENT_DIR instead of the live ones
const golden = !!process.env["SITE_CONTENT_DIR"];

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: SITE.url,
  trailingSlash: "always",
  devToolbar: { enabled: false },
  // The golden build keeps its own content store, apart from the live build's
  ...(golden && { cacheDir: "./node_modules/.astro-golden/" }),
  integrations: [
    ...sitemapWithLastmod(),
    dropUnusedPictures(),
    // The redirects name the live site's pages, which the fixture build doesn't have
    ...(golden ? [] : [redirectsCheck()]),
  ],
  markdown: {
    syntaxHighlight: false, // code blocks stay monochrome
    processor: satteri(siteMarkdown),
  },
  // The CSP only allows same-origin files: no inline <style>, and no data: URLs for small assets
  build: { inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
});
