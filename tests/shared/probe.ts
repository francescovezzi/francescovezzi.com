import type { Page } from "@playwright/test";

/** State recorded inside the page by `installProbe`. */
export interface Probe {
  violations: string[];
  copied: string | null;
}

/** What `installProbe` can be told: `refuseCopy` makes every clipboard write fail */
export interface ProbeOptions {
  refuseCopy?: boolean;
}

declare global {
  interface Window {
    __probe: Probe;
  }
}

/**
 * Runs before any page script (`page.addInitScript(installProbe)`). Init scripts are injected by
 * Playwright, so the page's CSP does not apply to them. Records every CSP and Trusted Types
 * violation, and replaces clipboard writes so copy buttons can be tested without browser
 * clipboard permissions: `page.addInitScript(installProbe, { refuseCopy: true })` makes the
 * write fail, as a browser that denies it would.
 */
export function installProbe(options?: ProbeOptions): void {
  const probe: Probe = { violations: [], copied: null };
  window.__probe = probe;
  document.addEventListener("securitypolicyviolation", (e) => {
    probe.violations.push(
      `${e.effectiveDirective} blocked ${e.blockedURI || "inline"}`,
    );
  });
  if (navigator.clipboard) {
    navigator.clipboard.writeText = async (text: string) => {
      if (options?.refuseCopy) throw new Error("clipboard refused");
      probe.copied = text;
    };
  }
}

/** What the page has recorded so far. */
export function readProbe(page: Page): Promise<Probe> {
  return page.evaluate(() => window.__probe);
}
