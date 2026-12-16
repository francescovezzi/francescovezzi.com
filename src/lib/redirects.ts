/*
 * public/_redirects, parsed and checked (docs/testing.md). Every published address must keep
 * working, because the slug is also the feed's guid and other sites link to it. The build runs
 * these checks on the file it ships (redirects-integration.ts), so a bad rule never deploys.
 * Pure functions: the build passes in what it reads from disk.
 */

interface Redirect {
  from: string;
  to: string;
  status: string;
  /** The line in the file, from 1 */
  line: number;
}

/** The rules of a `_redirects` file, and the lines that aren't rules */
function parseRedirects(text: string): {
  rules: Redirect[];
  problems: string[];
} {
  const rules: Redirect[] = [];
  const problems: string[] = [];
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const fields = line.split(/\s+/);
    const [from, to, status] = fields;
    if (fields.length !== 3 || !from || !to || !status) {
      problems.push(
        `line ${index + 1}: write "<from> <to> 301", not "${line}"`,
      );
      continue;
    }
    rules.push({ from, to, status, line: index + 1 });
  }
  return { rules, problems };
}

/** What the rules can't see: whether a page is served at a path */
export interface RedirectContext {
  pageExists: (path: string) => boolean;
}

const PLAIN_PATH = /^\/[^*:?#\s]*$/;

/** The path of a redirect target, without its #fragment */
const targetPath = (to: string) => to.split("#")[0] ?? to;

/** The other spelling of a path: with the trailing slash, or without */
const otherSpelling = (path: string) =>
  path.endsWith("/") ? path.slice(0, -1) : `${path}/`;

/** Whether a redirect target is a path on this site: one leading /, not a //host */
const onSite = (target: string) =>
  target.startsWith("/") && !target.startsWith("//");

/** Everything wrong with a set of rules */
function redirectProblems(
  rules: readonly Redirect[],
  { pageExists }: RedirectContext,
): string[] {
  const problems: string[] = [];
  const bySource = new Map(rules.map((rule) => [rule.from, rule]));

  for (const rule of rules) {
    const at = `line ${rule.line} (${rule.from} → ${rule.to})`;
    const target = targetPath(rule.to);

    if (!PLAIN_PATH.test(rule.from) || rule.from === "/") {
      problems.push(
        `${at}: "from" is one plain path such as /writing/old-post/: no wildcards, placeholders or query`,
      );
    }
    if (!onSite(target)) {
      problems.push(`${at}: "to" is a path on this site, starting with one /`);
    }
    if (rule.status !== "301") {
      problems.push(
        `${at}: the status is 301, a permanent move (without one, Cloudflare uses a temporary 302)`,
      );
    }
    if (rules.filter((other) => other.from === rule.from).length > 1) {
      problems.push(`${at}: ${rule.from} has two rules`);
    }
    if (onSite(target)) {
      if (!pageExists(target)) {
        problems.push(`${at}: nothing is served at ${target}`);
      }
      if (bySource.has(target) || bySource.has(otherSpelling(target))) {
        problems.push(
          `${at}: ${target} redirects again: point at the final page, so nobody follows a chain`,
        );
      }
    }
    if (pageExists(rule.from)) {
      problems.push(
        `${at}: a page is served at ${rule.from}, so the redirect would never run`,
      );
    }

    const other = bySource.get(otherSpelling(rule.from));
    if (!other) {
      problems.push(
        `${at}: add the same rule for ${otherSpelling(rule.from)}, which the server treats as another address`,
      );
    } else if (other.to !== rule.to) {
      problems.push(
        `${at}: ${otherSpelling(rule.from)} goes to ${other.to}: both spellings go to the same page`,
      );
    }
  }
  return problems;
}

/** Everything wrong with the text of a `_redirects` file: lines that aren't rules, and rules that are wrong */
export function redirectFileProblems(
  text: string,
  context: RedirectContext,
): string[] {
  const { rules, problems } = parseRedirects(text);
  return [...problems, ...redirectProblems(rules, context)];
}
