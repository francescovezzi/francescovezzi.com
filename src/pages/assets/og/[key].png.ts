import type { APIRoute, GetStaticPaths } from "astro";
import { getPosts } from "@/lib/collection";
import { ogCards, type OgCard } from "@/lib/og/card";
import { renderOgPng } from "@/lib/og/render";

/*
 * The link-preview cards (docs/spec.md §7): one PNG per page and per published post, drawn at
 * build time. `pnpm dev` draws them on request, drafts included: open /assets/og/<key>.png.
 */

export const getStaticPaths = (async () =>
  ogCards(await getPosts()).map((card) => ({
    params: { key: card.key },
    props: { card },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ card: OgCard }> = async ({ props }) =>
  new Response(new Uint8Array(await renderOgPng(props.card)), {
    headers: { "Content-Type": "image/png" },
  });
