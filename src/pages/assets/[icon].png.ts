import type { APIRoute, GetStaticPaths } from "astro";
import { ICON_NAMES, renderIcon, type IconName } from "@/lib/mark/icons";

/*
 * The PNG icons (docs/spec.md §7): drawn from the TV mark when the site is built, one file per name
 * in `ICONS` (src/lib/mark/icons.ts). `pnpm dev` draws them on request.
 */

export const getStaticPaths = (() =>
  ICON_NAMES.map((name) => ({
    params: { icon: name },
    props: { name },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ name: IconName }> = async ({ props }) =>
  new Response(new Uint8Array(await renderIcon(props.name)), {
    headers: { "Content-Type": "image/png" },
  });
