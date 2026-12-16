import { z } from "astro/zod";

const MESSAGE = "Write the date as YYYY-MM-DD";
export const MS_PER_DAY = 86_400_000;

/** A date for `<time datetime>`: 2026-06-04 */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * A date for structured data and `article:*_time`: midnight UTC of the day, with its time zone, as
 * ISO 8601 asks of a date with a time: 2026-06-04T00:00:00+00:00. It is the same day the page shows.
 */
export function isoDateTime(date: Date): string {
  return `${isoDate(date)}T00:00:00+00:00`;
}

/**
 * A calendar day, written YYYY-MM-DD (docs/spec.md §4). YAML reads an unquoted one as a Date at
 * midnight UTC and a quoted one as a string. Nothing else passes: "June 4, 2026" would be read
 * in the build machine's time zone, and a time of day has no place in a post's date.
 */
export const day = z
  .union([z.date(), z.iso.date().transform((text) => new Date(text))], MESSAGE)
  .refine((date) => date.getTime() % MS_PER_DAY === 0, MESSAGE);

/**
 * The day of the build, as a date at midnight UTC, the way post dates are read. The footer's ©
 * year and the rule against future dates both follow it. `SITE_BUILD_DATE` (YYYY-MM-DD) pins it:
 * the golden build sets it, so its screenshots don't change when the year does. The name is the
 * project's own, like `SITE_CONTENT_DIR`: the reproducible-builds variable `SOURCE_DATE_EPOCH`
 * is set by Nix shells and some builders, and would quietly date the live site.
 */
export function buildDay(): Date {
  const pinned = process.env["SITE_BUILD_DATE"];
  if (pinned === undefined) {
    return new Date(Math.floor(Date.now() / MS_PER_DAY) * MS_PER_DAY);
  }
  // An empty value is refused too: a pin that is set and blank is a mistake, not a default
  const parsed = day.safeParse(pinned);
  if (!parsed.success) {
    throw new Error(
      `SITE_BUILD_DATE is a day written YYYY-MM-DD, not "${pinned}"`,
    );
  }
  return parsed.data;
}
