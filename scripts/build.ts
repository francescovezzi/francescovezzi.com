import { spawn } from "node:child_process";
import { stripVTControlCharacters } from "node:util";

/*
 * `pnpm build`: `astro build`, failing when it prints a warning (docs/spec.md §12). Astro has no
 * flag for it, and `pnpm verify` and CI reach it through `pnpm test:e2e`, so a warning stops a
 * release the way a failing test does. The output is shown as it comes. What counts as a warning:
 * - a line Astro's logger tags `[WARN]`, which it writes to stdout (an integration's and Vite's
 *   warnings come through it);
 * - anything on stderr, where a clean build prints nothing: Node's own warnings and a plugin's
 *   `console.warn` go there, and so does an error, which fails the build before this matters.
 * Cloudflare builds with `astro build` alone (docs/testing.md, Two lines of defence), so a warning
 * there never blocks a deploy.
 */

const output = { stdout: "", stderr: "" };

const build = spawn("astro", ["build", ...process.argv.slice(2)], {
  stdio: ["inherit", "pipe", "pipe"],
  // Piped, the output loses its colours: keep them for a person who is watching
  env: {
    ...process.env,
    ...(process.stdout.isTTY ? { FORCE_COLOR: "1" } : {}),
  },
});

for (const name of ["stdout", "stderr"] as const) {
  build[name].setEncoding("utf8");
  build[name].on("data", (text: string) => {
    process[name].write(text);
    output[name] += text;
  });
}

build.on("error", (error) => {
  console.error(`pnpm build could not start astro: ${error.message}`);
  process.exitCode = 1;
});

build.on("close", (code) => {
  // A failed build has said why: its exit code is the verdict (none, or a negative one, when it
  // was killed or never started)
  if (code !== 0) {
    process.exitCode = code !== null && code > 0 ? code : 1;
    return;
  }
  const lines = (text: string) =>
    stripVTControlCharacters(text)
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "");
  const warnings = [
    ...lines(output.stdout).filter((line) => line.includes("[WARN]")),
    ...lines(output.stderr),
  ];
  if (warnings.length === 0) return;

  console.error(
    "\npnpm build printed warnings, and a build must print none (docs/spec.md §12). Fix what they name:\n" +
      warnings.map((line) => `  ${line}`).join("\n"),
  );
  process.exitCode = 1;
});
