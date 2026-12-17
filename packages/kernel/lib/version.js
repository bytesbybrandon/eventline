'use strict';

/* Versions and the ranges the kernel reads: exact, ^ and ~, with npm's meaning. No dependency, by design. */
const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
const RANGE = /^([~^]?)(\d+)(?:\.(\d+)(?:\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?)?)?$/;

/* { nums: [major, minor, patch], pre: [identifiers] }, or null. */
function parseVersion(text) {
  const m = typeof text === 'string' && VERSION.exec(text);
  return m ? { nums: [+m[1], +m[2], +m[3]], pre: m[4] ? m[4].split('.') : [] } : null;
}

function compareIds(a, b) {
  const na = /^\d+$/.test(a);
  const nb = /^\d+$/.test(b);
  if (na && nb) return Math.sign(+a - +b);
  if (na !== nb) return na ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/* Semver precedence. */
function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a.nums[i] !== b.nums[i]) return Math.sign(a.nums[i] - b.nums[i]);
  if (!a.pre.length || !b.pre.length) return Math.sign(b.pre.length - a.pre.length);
  for (let i = 0; i < Math.min(a.pre.length, b.pre.length); i++) {
    const c = compareIds(a.pre[i], b.pre[i]);
    if (c) return c;
  }
  return Math.sign(a.pre.length - b.pre.length);
}

/* { low, high } with high exclusive (null for an exact version), or null for text the kernel cannot read. */
function parseRange(text) {
  const m = typeof text === 'string' && RANGE.exec(text.trim());
  if (!m) return null;
  const [, op, major, minor, patch, pre] = m;
  if (!op && (minor === undefined || patch === undefined)) return null;
  if (pre && patch === undefined) return null;
  const nums = [+major, minor === undefined ? 0 : +minor, patch === undefined ? 0 : +patch];
  const low = { nums, pre: pre ? pre.split('.') : [] };
  if (!op) return { low, high: null };
  const parts = patch !== undefined ? 3 : minor !== undefined ? 2 : 1;
  let at; // the index that is bumped for the exclusive upper bound
  if (op === '~') at = parts === 1 ? 0 : 1;
  else at = nums[0] > 0 || parts === 1 ? 0 : nums[1] > 0 || parts === 2 ? 1 : 2;
  const high = nums.map((n, i) => (i < at ? n : i === at ? n + 1 : 0));
  return { low, high: { nums: high, pre: [] } };
}

/* npm's meaning: a pre-release version matches only when the range's lower bound is a pre-release of the same major.minor.patch. */
function satisfies(version, range) {
  const v = typeof version === 'string' ? parseVersion(version) : version;
  const r = typeof range === 'string' ? parseRange(range) : range;
  if (!v || !r) return false;
  if (v.pre.length && !(r.low.pre.length && v.nums.every((n, i) => n === r.low.nums[i]))) return false;
  if (!r.high) return compare(v, r.low) === 0;
  return compare(v, r.low) >= 0 && compare(v, r.high) < 0;
}

module.exports = { parseVersion, parseRange, satisfies, compare };
