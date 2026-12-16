import { test as base, expect } from "@playwright/test";
import { waitForRender } from "../shared/render";

interface GoldenFixtures {
  /** Opens a page of the fixture site and waits until it has rendered */
  visit: (path: string) => Promise<void>;
}

export const test = base.extend<GoldenFixtures>({
  visit: async ({ page }, use) => {
    await use(async (path) => {
      await page.goto(path);
      await waitForRender(page);
    });
  },
});

export { expect };
