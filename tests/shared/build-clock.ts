/*
 * Builds the site as if it were another day, to find what a build reads from the clock (the
 * footer's year was one). Preload it into a build, never into a test run: a frozen clock would
 * stop Playwright's own timeouts. The recipe is in docs/testing.md, "When a test is flaky".
 *
 * Every `new Date()`, `Date()` and `Date.now()` in the process, and in the processes it starts,
 * reads FAKE_NOW. A date written out, like `new Date("2026-06-04")`, is left alone.
 */
const fakeNow = Date.parse(process.env["FAKE_NOW"] ?? "");
if (Number.isNaN(fakeNow)) {
  throw new Error('Set FAKE_NOW to a moment, like "2027-06-15T12:00:00Z"');
}

const RealDate = Date;
const FakeDate = new Proxy(RealDate, {
  construct: (target, args, newTarget) =>
    Reflect.construct(target, args.length === 0 ? [fakeNow] : args, newTarget),
  // `Date()` without `new` is the current time as text
  apply: (target) => new target(fakeNow).toString(),
});

// A date made here says it was made by `Date`, as one from the real class does: code that checks
// `value.constructor === Date` takes the same branch as it would on the real clock
RealDate.prototype.constructor = FakeDate;
RealDate.now = () => fakeNow;
globalThis.Date = FakeDate;
