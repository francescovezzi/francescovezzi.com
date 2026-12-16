import { expect, type Page } from "@playwright/test";

/*
 * Every control shows its keyboard focus ring, and nothing cuts it off (docs/spec.md §12, WCAG 2.4.7).
 * A ring is drawn outside its control, so an ancestor whose `overflow` isn't visible clips it:
 * inside such a container a ring goes inside the control (--ring-inset) or around the container.
 * Axe doesn't test this, and the screenshots never show a focused control, so the check is
 * geometric. For each focusable control it finds what draws the ring (the control, a container
 * through :has(), or the control's ::after), works out the ring's box, and requires it to sit
 * inside every clipping ancestor and inside the window's width.
 *
 * It names no page: the spec that runs it opens the pages.
 */

/** Runs in the page: the controls that have no ring, or whose ring is cut off. */
function findFocusProblems(): string[] {
  type Box = { left: number; top: number; right: number; bottom: number };
  const problems: string[] = [];
  // Controls whose ring was looked at: a page where none could be focused would pass with no
  // problems, and so would a selector that no longer finds the controls
  let checked = 0;
  const px = (value: string) => Number.parseFloat(value) || 0;
  const label = (el: Element) => {
    const text = el.getAttribute("aria-label") ?? el.textContent ?? "";
    return `${el.tagName.toLowerCase()} "${text.replace(/\s+/g, " ").trim().slice(0, 40)}"`;
  };
  const paddingBox = (el: Element): Box => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      left: rect.left + px(style.borderLeftWidth),
      top: rect.top + px(style.borderTopWidth),
      right: rect.right - px(style.borderRightWidth),
      bottom: rect.bottom - px(style.borderBottomWidth),
    };
  };
  const grown = (box: Box, style: CSSStyleDeclaration): Box => {
    const by = px(style.outlineOffset) + px(style.outlineWidth);
    return {
      left: box.left - by,
      top: box.top - by,
      right: box.right + by,
      bottom: box.bottom + by,
    };
  };
  const drawsRing = (style: CSSStyleDeclaration) =>
    style.outlineStyle !== "none" && px(style.outlineWidth) > 0;

  /** The ring's box, and the element from which clipping ancestors count */
  const ringOf = (
    el: Element,
  ): { ring: Box; clipFrom: Element | null } | null => {
    // The control itself, or a container that draws it for the control
    for (
      let node: Element | null = el;
      node && node !== document.body;
      node = node.parentElement
    ) {
      const style = getComputedStyle(node);
      if (drawsRing(style)) {
        return {
          ring: grown(node.getBoundingClientRect(), style),
          clipFrom: node.parentElement,
        };
      }
      // The control's own ::after, positioned inside its nearest positioned ancestor
      if (node === el) {
        const after = getComputedStyle(el, "::after");
        if (drawsRing(after) && after.position === "absolute") {
          let origin: Element | null = el;
          while (origin && getComputedStyle(origin).position === "static") {
            origin = origin.parentElement;
          }
          if (!origin) continue;
          const inner = paddingBox(origin);
          const box = {
            left: inner.left + px(after.left),
            top: inner.top + px(after.top),
            right: inner.right - px(after.right),
            bottom: inner.bottom - px(after.bottom),
          };
          return { ring: grown(box, after), clipFrom: el };
        }
      }
    }
    return null;
  };

  const controls = document.querySelectorAll<HTMLElement>(
    'a[href], button, summary, [tabindex]:not([tabindex="-1"])',
  );
  for (const control of controls) {
    // Not rendered: the other form of "On this page"
    if (control.getClientRects().length === 0) continue;

    control.focus({ preventScroll: true });
    // A control that can't take focus right now (inside a closed disclosure) needs no ring
    if (document.activeElement !== control) continue;
    checked++;
    const found = ringOf(control);
    if (!found) {
      problems.push(`${label(control)} has no focus ring`);
      continue;
    }
    const { ring, clipFrom } = found;

    for (
      let a = clipFrom;
      a && a !== document.body && a !== document.documentElement;
      a = a.parentElement
    ) {
      const style = getComputedStyle(a);
      if (style.overflowX === "visible" && style.overflowY === "visible")
        continue;
      const clip = paddingBox(a);
      if (
        ring.left < clip.left - 0.5 ||
        ring.top < clip.top - 0.5 ||
        ring.right > clip.right + 0.5 ||
        ring.bottom > clip.bottom + 0.5
      ) {
        problems.push(`${label(control)}: its ring is cut off by ${label(a)}`);
      }
    }
    if (
      ring.left < -0.5 ||
      ring.right > document.documentElement.clientWidth + 0.5
    ) {
      problems.push(`${label(control)}: its ring leaves the window`);
    }
  }
  if (checked === 0) problems.push("no control could take focus");
  return problems;
}

/** Presses a key first, so focus moved by the script counts as keyboard focus (:focus-visible), then runs the check on the page that is open. */
export async function expectFocusRings(page: Page): Promise<void> {
  await page.keyboard.press("Tab");
  expect(await page.evaluate(findFocusProblems)).toEqual([]);
}
