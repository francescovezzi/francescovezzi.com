import { NOT_FOUND_PATH } from "../shared/pages";
import { KITCHEN_SINK, KITCHEN_SINK_PATH, pathOfPost, PLAIN } from "./expected";

/**
 * One page per layout of the fixture site: the pages, the shapes of a post page and the 404. The
 * screenshots, the overflow check, the face check, the accessibility check and the focus-ring
 * check all run on these, so a layout is added here once. A page the site builds and this list
 * leaves out fails pages.spec.ts.
 *
 * A post page has two independent choices, a cover and "On this page", so each is shown present and
 * absent: the kitchen-sink post has both, with every designed block in it, and the plain post
 * neither (why no shape with only one of them: docs/decisions.md, "A screenshot per layout"). From
 * 1024px "On this page" also decides the layout, so the two are also the two layouts of a post: the
 * text beside the list, and the centred column.
 */
export const PAGES = [
  { name: "home", path: "/" },
  { name: "writing", path: "/writing/" },
  { name: "about", path: "/about/" },
  { name: `post-${KITCHEN_SINK}`, path: KITCHEN_SINK_PATH },
  { name: `post-${PLAIN}`, path: pathOfPost(PLAIN) },
  { name: "not-found", path: NOT_FOUND_PATH },
];
