/*
 * The copy buttons in a post's body (docs/spec.md §6): Copy on code blocks, and the link icon on
 * section headings. The Markdown pipeline emits them (src/lib/markdown/site-chrome.ts); this
 * finds them by data-copy-code and data-copy-link, and reports in the page's
 * data-copy-status region.
 */
import { isPlainClick, replaceHash } from "@/scripts/anchors";
import { copyText, showCopyResult } from "@/scripts/clipboard";

const status = document.querySelector<HTMLElement>("[data-copy-status]");

if (status) {
  // One listener for every control: a post holds as many as it has sections and code blocks
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;

    const codeButton = event.target.closest<HTMLElement>("[data-copy-code]");
    if (codeButton) {
      void copyCode(codeButton, status);
      return;
    }

    const headingLink =
      event.target.closest<HTMLAnchorElement>("[data-copy-link]");
    // Modified clicks (open in a new tab...) go to the browser
    if (headingLink && isPlainClick(event)) {
      event.preventDefault();
      void copyHeadingLink(headingLink, status);
    }
  });
}

/** Copies the code of the block the button belongs to: the div that holds the bar and the pre */
async function copyCode(button: HTMLElement, region: HTMLElement) {
  const code = button.closest("div:has(> pre > code)")?.querySelector("code");
  if (!code) return;
  const copied = await copyText(code.textContent);
  showCopyResult(
    button,
    region,
    copied
      ? "Code copied to clipboard"
      : "Couldn’t copy — select the code instead",
    copied,
  );
}

/** Puts #section in the address bar, then copies the link's own full URL */
async function copyHeadingLink(link: HTMLAnchorElement, region: HTMLElement) {
  replaceHash(link.hash.slice(1));
  const copied = await copyText(link.href);
  showCopyResult(
    link,
    region,
    copied ? "Link to section copied" : "Section link is in the address bar",
    copied,
  );
}
