/*
 * In-page links (docs/spec.md §6): "On this page" and the copy-link buttons on headings agree on what
 * a click does, how the address bar changes, and where a jump lands.
 */

/** A click the page handles itself; a modified one (new tab, new window, download) is the browser's */
export function isPlainClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/** Puts #id in the address bar without a jump or a history entry */
export function replaceHash(id: string): void {
  try {
    window.history.replaceState(null, "", `#${id}`);
  } catch {
    // A sandboxed frame can't change its address; everything else still works
  }
}

/** The document position that puts `element` on its scroll-margin line (--anchor-top) */
export function anchorY(element: HTMLElement): number {
  const margin = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  return element.getBoundingClientRect().top + window.scrollY - margin;
}
