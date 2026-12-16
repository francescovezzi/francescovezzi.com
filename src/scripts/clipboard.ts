/*
 * Copying, and the feedback after it (docs/spec.md §6): used on posts, by code blocks and heading
 * links, which report in the post's one status region.
 */

/** How long the feedback stays (docs/spec.md §6); the copy tests derive their checkpoints from it */
export const FEEDBACK_MS = 1800;

interface Feedback {
  control: HTMLElement;
  frame: number;
  reset: number;
}

/** The feedback now showing: one channel for every copy */
let showing: Feedback | undefined;

/** Writes text to the clipboard. Resolves false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Shows the outcome of a copy for 1.8 s: on success, `data-copied="true"` on the control (CSS
 * swaps its icon and colour); either way, the message in its visually hidden `role="status"`
 * region. A new copy ends the previous one, so only the latest control shows "Copied" and the
 * message stays for 1.8 s after the latest copy. The region is emptied first, so repeating the
 * same message announces it again.
 */
export function showCopyResult(
  control: HTMLElement,
  status: HTMLElement,
  message: string,
  copied: boolean,
): void {
  if (showing) {
    window.cancelAnimationFrame(showing.frame);
    window.clearTimeout(showing.reset);
    delete showing.control.dataset.copied;
  }
  if (copied) control.dataset.copied = "true";

  status.textContent = "";
  const frame = window.requestAnimationFrame(() => {
    status.textContent = message;
  });
  const reset = window.setTimeout(() => {
    // The frame too: when frames are throttled, the message must not appear after this clears it
    window.cancelAnimationFrame(frame);
    delete control.dataset.copied;
    status.textContent = "";
    showing = undefined;
  }, FEEDBACK_MS);
  showing = { control, frame, reset };
}
