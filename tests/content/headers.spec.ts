import { expect, test } from "@playwright/test";
import { readHeaderRules } from "../shared/headers-file";

/*
 * What public/_headers must keep whatever else is edited, written by hand and on purpose not
 * derived from the file. The build and live tests read the file and prove it is delivered as
 * written; these prove what is written is safe. Loosening one is a decision: change it here,
 * with the reason. The CSP is not pinned word for word, so a harmless new directive needs no edit.
 */

const rules = readHeaderRules();
const everywhere = rules.filter((rule) => rule.path === "/*");
const headers = everywhere[0]?.set ?? {};

/** A header of the `/*` rule, or "" so an absent one fails its own comparison */
const header = (name: string) => headers[name] ?? "";

/** A year in seconds, the unit of max-age */
const YEAR = 365 * 24 * 60 * 60;

/** The max-age of a header value, NaN when it has none */
const maxAge = (value: string): number =>
  Number(/max-age=(\d+)/.exec(value)?.[1]);

test("one rule sends the security headers to every path", () => {
  expect(everywhere).toHaveLength(1);
});

test.describe("Content-Security-Policy", () => {
  const csp = new Map(
    header("content-security-policy")
      .split(";")
      .map((directive) => directive.trim())
      .filter(Boolean)
      .map((directive): [string, string[]] => {
        const [name = "", ...sources] = directive.split(/\s+/);
        return [name, sources];
      }),
  );

  test("denies by default, and scripts and styles come from this site only", () => {
    expect(csp.get("default-src")).toEqual(["'none'"]);
    expect(csp.get("script-src")).toEqual(["'self'"]);
    expect(csp.get("style-src")).toEqual(["'self'"]);
  });

  test("cannot be based, framed or posted to", () => {
    expect(csp.get("base-uri")).toEqual(["'none'"]);
    expect(csp.get("form-action")).toEqual(["'none'"]);
    expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
  });

  test("requires Trusted Types and allows no policy", () => {
    expect(csp.get("require-trusted-types-for")).toEqual(["'script'"]);
    expect(csp.get("trusted-types")).toEqual(["'none'"]);
  });

  test("no directive allows another origin, inline code, eval or data: URLs", () => {
    const allowed = new Set(["'none'", "'self'", "'script'"]);
    const offenders = [...csp].flatMap(([name, sources]) =>
      sources
        .filter((source) => !allowed.has(source))
        .map((source) => `${name} ${source}`),
    );
    expect(offenders).toEqual([]);
  });
});

test("HSTS lasts at least a year", () => {
  expect(maxAge(header("strict-transport-security"))).toBeGreaterThanOrEqual(
    YEAR,
  );
});

test("browsers are told not to sniff, frame or leak", () => {
  expect(header("x-content-type-options")).toBe("nosniff");
  expect(header("x-frame-options")).toBe("DENY");
  expect(header("x-permitted-cross-domain-policies")).toBe("none");
  expect([
    "no-referrer",
    "same-origin",
    "strict-origin",
    "strict-origin-when-cross-origin",
  ]).toContain(header("referrer-policy"));
});

test("the site is cross-origin isolated", () => {
  expect(header("cross-origin-opener-policy")).toBe("same-origin");
  expect(header("cross-origin-embedder-policy")).toBe("require-corp");
  expect(header("cross-origin-resource-policy")).toBe("same-origin");
});

test("the Permissions-Policy denies the sensors, and leaves the clipboard write to the copy buttons", () => {
  const policy = header("permissions-policy")
    .split(",")
    .map((feature) => feature.trim());
  for (const feature of ["camera", "microphone", "geolocation"]) {
    expect(policy, feature).toContain(`${feature}=()`);
  }
  expect(policy.join(), "clipboard-write").not.toContain("clipboard-write");
});

test("only fingerprinted files are cached, for a year and immutable", () => {
  const cached = rules.filter((rule) => "cache-control" in rule.set);
  expect(cached.map((rule) => rule.path)).toEqual(["/_astro/*"]);
  const value = cached[0]?.set["cache-control"] ?? "";
  expect(value).toContain("immutable");
  expect(maxAge(value)).toBeGreaterThanOrEqual(YEAR);
});

test("only the feed's cover and figure images may be embedded by other origins", () => {
  const embeddable = rules.filter(
    (rule) => rule.set["cross-origin-resource-policy"] === "cross-origin",
  );
  expect(embeddable.map((rule) => rule.path)).toEqual(["/_astro/*.jpg"]);
});

test("a rule that sets a header the `/*` rule sets detaches it first, so no value is comma-joined", () => {
  const joined = rules
    .filter((rule) => rule.path !== "/*")
    .flatMap((rule) =>
      Object.keys(rule.set)
        .filter((name) => name in headers && !rule.detach.includes(name))
        .map((name) => `${rule.path} sets ${name}`),
    );
  expect(joined).toEqual([]);
});

test("noindex is for preview URLs only, never for the real domain", () => {
  expect(headers).not.toHaveProperty("x-robots-tag");
  const noindex = rules.filter((rule) => "x-robots-tag" in rule.set);
  for (const rule of noindex) {
    expect(rule.path, "a host pattern that is not francescovezzi.com").toMatch(
      /^https:\/\/[^/]*workers\.dev\//,
    );
  }
});
