import type { APIRoute } from "astro";
import { faviconSvg } from "@/lib/mark/icons";

/* The SVG favicon (docs/spec.md §7): the TV mark itself, so it is sharp at any size. */
export const GET: APIRoute = () =>
  new Response(faviconSvg(), {
    headers: { "Content-Type": "image/svg+xml" },
  });
