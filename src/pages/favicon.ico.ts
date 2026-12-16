import type { APIRoute } from "astro";
import { renderIco } from "@/lib/mark/icons";

/* /favicon.ico (docs/spec.md §7): what a crawler asks for without reading the head. */
export const GET: APIRoute = async () =>
  new Response(new Uint8Array(await renderIco()), {
    headers: { "Content-Type": "image/x-icon" },
  });
