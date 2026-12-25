'use strict';

/* The gzip size of each browser bundle against its limit in bundle-limits.json (specs/065-bundle-size-report).
 * test/site.test.js and scripts/bench.js require it; CI runs it as a command:
 *   node scripts/bundle-sizes.js [--base <commit>] [--out <file>]
 * It prints a Markdown table, appends it to $GITHUB_STEP_SUMMARY when set, writes it to --out for the pull request
 * comment, and exits 1 when a bundle is over its limit or missing.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const LIMITS = 'products/eventline/bundle-limits.json';
const MARKER = '<!-- bundle-sizes -->';

/**
 * The limits file: bundle path (relative to the package) to its gzip limit in bytes.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build and CI tooling)
 * - Complexity: O(b) where b = bundles in the limits file (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 1.0 measured; threshold <= 25
 * - Caching: none
 */
function limits() {
  return JSON.parse(fs.readFileSync(path.join(root, 'bundle-limits.json'), 'utf8'));
}

const gzipOf = (buffer) => zlib.gzipSync(buffer).length;

/* The gzip size of a bundle at a commit: null when the commit lacks the file. */
function sizeAt(base, file) {
  const r = spawnSync('git', ['show', `${base}:./${file}`], { cwd: root, maxBuffer: 1 << 26 });
  return r.status === 0 ? gzipOf(r.stdout) : null;
}

/* A base the CLI can compare with: not empty, not all zeros (a push with no previous commit) and present in the clone. */
function usableBase(base) {
  if (!base || /^0+$/.test(base)) return false;
  return spawnSync('git', ['cat-file', '-e', `${base}^{commit}`], { cwd: root }).status === 0;
}

/**
 * One row per bundle in the limits file: { file, gzip, limit, base }.
 * gzip is null for a missing file; base is the size at the base commit, null when the file is new there,
 * and undefined when there is no usable base.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build and CI tooling)
 * - Complexity: O(b · s) where b = bundles, s = bundle bytes (one gzip each, twice with a base) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 1.0 measured; threshold <= 25 (its row callback: CC 3, 75%, CRAP 3.1)
 * - Caching: none
 */
function measure(base) {
  const compare = usableBase(base);
  return Object.entries(limits()).map(([file, limit]) => {
    const full = path.join(root, file);
    const gzip = fs.existsSync(full) ? gzipOf(fs.readFileSync(full)) : null;
    return { file, gzip, limit, base: compare ? sizeAt(base, file) : undefined };
  });
}

/**
 * The message for each bundle over its limit or missing; empty when every bundle is within its limit.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build and CI tooling)
 * - Complexity: O(b) where b = rows (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 1.0 measured; threshold <= 25 (its row callback: CC 3, 100%, CRAP 3.0)
 * - Caching: none
 */
function overLimit(rows) {
  return rows.flatMap(({ file, gzip, limit }) => {
    if (gzip === null) return [`${file} is missing; every bundle in ${LIMITS} must exist.`];
    if (gzip > limit) return [`${file} is ${gzip} bytes gzip, over its limit of ${limit} in ${LIMITS}; crossing or raising a limit needs the owner's OK.`];
    return [];
  });
}

const change = ({ gzip, base }) => {
  if (base === undefined) return 'n/a';
  if (base === null) return 'new';
  const d = (gzip ?? 0) - base;
  return d > 0 ? `+${d}` : String(d);
};
const status = ({ gzip, limit }) => (gzip === null ? 'missing' : gzip > limit ? 'over' : 'within');

/**
 * The Markdown table of the rows: bundle, gzip bytes, limit, change against the base and status.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build and CI tooling)
 * - Complexity: O(b) where b = rows (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 3.0 measured; threshold <= 25
 * - Caching: none
 */
function table(rows) {
  const lines = ['| Bundle | gzip bytes | Limit | Change | Status |', '|---|---|---|---|---|'];
  for (const r of rows) lines.push(`| \`${r.file}\` | ${r.gzip ?? '-'} | ${r.limit} | ${change(r)} | ${status(r)} |`);
  return lines.join('\n');
}

function main(argv) {
  const arg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const rows = measure(arg('--base'));
  const report = `### eventline bundle sizes\n\nLimits are in \`${LIMITS}\`; crossing or raising one needs the owner's OK.\n\n${table(rows)}\n`;
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
  const out = arg('--out');
  if (out) fs.writeFileSync(path.resolve(process.cwd(), out), `${MARKER}\n${report}`);
  const messages = overLimit(rows);
  for (const m of messages) console.error(m);
  return messages.length ? 1 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { limits, measure, overLimit, table };
