import { expect, test } from "@playwright/test";
import { readRedirects } from "../shared/redirects";

/*
 * public/_redirects: the addresses that were published and have moved. Cloudflare reads the file
 * from dist/. The build checks the rules themselves (src/lib/redirects.ts: tests/unit/
 * redirects.spec.ts); this is what the server does with them.
 */

const rules = readRedirects();

test("the server answers each redirect with a 301 to its target", async ({
  request,
}) => {
  for (const rule of rules) {
    const response = await request.get(rule.from, { maxRedirects: 0 });
    expect.soft(response.status(), rule.from).toBe(301);
    expect.soft(response.headers()["location"], rule.from).toBe(rule.to);
  }
});
