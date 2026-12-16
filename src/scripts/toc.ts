/*
 * "On this page" (docs/spec.md §6): marks the section being read and glides to a section on a click.
 * The links are found by `data-toc-link`, which holds the heading's id. The page renders two
 * forms of the TOC, a disclosure and a column; both list the same sections, so both are kept
 * in step.
 */
import { anchorY, isPlainClick, replaceHash } from "@/scripts/anchors";

/** A section is being read once its heading has passed a line this far down the window... */
const READING_LINE_RATIO = 0.25;
/** ...but never a line above this many pixels */
const READING_LINE_MIN_PX = 120;
/** Where `scrollend` isn't supported, a glide is taken to be over after this long */
const JUMP_FALLBACK_MS = 1200;

const links = [
  ...document.querySelectorAll<HTMLAnchorElement>("[data-toc-link]"),
];
// Both forms list the same sections, in document order
const headings = [
  ...new Set(links.map((link) => link.dataset["tocLink"])),
].flatMap((id) => {
  const heading = id ? document.getElementById(id) : null;
  return heading ? [heading] : [];
});

/** The id of the section marked as being read */
let current: string | undefined;
/** Whether a glide to a clicked section is under way, during which the spy keeps out */
let jumping = false;
let spyFrame = 0;
let jumpTimer = 0;

function markCurrent(id: string) {
  if (id === current) return;
  current = id;
  for (const link of links) {
    if (link.dataset["tocLink"] === id) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

/** Whether the page scrolls and is at its end */
function atEnd() {
  const { scrollHeight } = document.documentElement;
  return (
    scrollHeight > window.innerHeight &&
    window.scrollY + window.innerHeight >= scrollHeight - 1
  );
}

/**
 * Marks the last heading whose top has passed the reading line. At the end of the page the
 * headings below the line can't reach it: one a click marked stays marked, else the last is.
 */
function spy() {
  if (jumping) return;
  const line = Math.max(
    READING_LINE_MIN_PX,
    window.innerHeight * READING_LINE_RATIO,
  );
  let passed = 0;
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top > line) break;
    passed += 1;
  }
  const below = headings.slice(passed);
  const last = below.at(-1);
  if (last && atEnd()) {
    markCurrent(below.find(({ id }) => id === current)?.id ?? last.id);
  } else {
    markCurrent(headings[passed - 1]?.id ?? "");
  }
}

function scheduleSpy() {
  if (spyFrame) return;
  spyFrame = requestAnimationFrame(() => {
    spyFrame = 0;
    spy();
  });
}

function stopWaitingForGlide() {
  window.removeEventListener("scrollend", endJump);
  window.clearTimeout(jumpTimer);
}

function endJump() {
  stopWaitingForGlide();
  jumping = false;
  spy();
}

/** Keeps the spy out until the glide ends, so the clicked item stays current on the way */
function waitForGlide() {
  stopWaitingForGlide();
  jumping = true;
  window.addEventListener("scrollend", endJump);
  jumpTimer = window.setTimeout(endJump, JUMP_FALLBACK_MS);
}

/**
 * Glides to the section (at once under Reduce Motion), with no history entry, and moves
 * focus to its heading for keyboard and screen-reader users.
 */
function jump(event: MouseEvent, id: string) {
  const heading = document.getElementById(id);
  if (!heading || !isPlainClick(event)) return;
  event.preventDefault();

  markCurrent(id);
  const top = anchorY(heading);
  // Already there, with no glide to redirect: nothing would scroll, so nothing would end the pause
  if (jumping || Math.abs(top - window.scrollY) >= 1) {
    waitForGlide();
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  }
  replaceHash(id);
  heading.focus({ preventScroll: true });
}

for (const link of links) {
  const id = link.dataset["tocLink"];
  if (id) link.addEventListener("click", (event) => jump(event, id));
}
window.addEventListener("scroll", scheduleSpy, { passive: true });
window.addEventListener("resize", scheduleSpy);
spy();
