// Test doubles for the clock and id ports (spec 007, FR-005); each passes its port's contract in test/ports.test.js.

// A clock stopped at one normalized ISO time: no time passes, every call returns the same instant.
export const fixedClock = (at = '2026-12-22T00:00:00.000Z') => ({ now: () => at });

// Ids from a counter: unique within one instance only, not across instances or processes, and not time ordered.
export function counterIds(prefix = 'id') {
  let n = 0;
  return { next: () => `${prefix}-${++n}` };
}
