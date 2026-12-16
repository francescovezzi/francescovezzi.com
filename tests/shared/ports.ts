/**
 * The ports the test servers use, one each, so suites can run at the same time and never reach
 * the dev server on 4321. `pnpm preview` (4323) is for people, in package.json.
 */
export const PORTS = {
  /** dist/, for tests/e2e and tests/build */
  e2e: 4322,
  /** dist-golden/, for tests/golden */
  golden: 4326,
} as const;

export const origin = (port: number) => `http://127.0.0.1:${port}`;
