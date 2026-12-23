// Edits made from the UI (header toggles, the Services tab) rewrite only the statements they change, so the rest of
// the text, comments included, stays as the user wrote it.
import { parseArch } from './index.js';
import { targetKey } from './modules/deploy.js';

const NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;
export const quote = (name) => (NAME.test(name) ? name : `"${String(name).replace(/["\\]/g, '\\$&')}"`);

const styleLine = (s) => `style ${s.mode} ${s.persistence} ${s.topology}`;
const groupingLine = ({ label, share, names }) => `${share === 'store' ? 'group' : 'unit'} ${quote(label)} { services: ${names.map(quote).join(', ')} }`;
const scaleLine = (name, n) => `scale ${quote(name)} fixed ${n}`;

// changes: { at: 0-based line index, remove: line count, lines: replacement }. Applied bottom-up so indexes hold.
function edit(text, changes) {
  const ls = String(text).split('\n');
  for (const c of [...changes].sort((a, b) => b.at - a.at)) ls.splice(c.at, c.remove, ...c.lines);
  return ls.join('\n');
}
const replace = (st, lines) => ({ at: st.line - 1, remove: st.endLine - st.line + 1, lines });
const append = (text, line) => {
  const t = String(text).replace(/\s+$/, '');
  return `${t}${t ? '\n' : ''}${line}\n`;
};

const groupingsOf = (overlay) => [...overlay.style.groups, ...overlay.deploy.units];
const scalesFor = (overlay, key) => overlay.deploy.scales.filter((s) => targetKey(overlay.deploy.units, s.target) === key);

/**
 * Writes the style line, replacing the current one or adding it after `uses` (else `arch 1`, else first); reuses the caller's overlay of the text.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): one parse only when the caller passes no overlay, plus one pass over the lines
 * - Cyclomatic Complexity (CC): 5 counted by hand (the default parameter counts as a branch); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 5.0 from those two (10.8 before #251, when the insert branch had no test); threshold <= 10
 * - Caching: none
 */
export function setStyle(text, style, overlay = parseArch(text).overlay) {
  const current = overlay.style.style;
  if (current) return edit(text, [replace(current, [styleLine(style)])]);
  const after = overlay.core.uses ?? overlay.core.arch;
  return edit(text, [{ at: after ? after.endLine : 0, remove: 0, lines: [styleLine(style)] }]);
}

export const addGrouping = (text, grouping) => append(text, groupingLine(grouping));

// A unit's scale line goes with it.
/**
 * Removes a grouping, and a unit's scale lines with it; unknown ids leave the text as it is.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): one parse only when the caller passes no overlay, plus one pass over the lines and the groupings
 * - Cyclomatic Complexity (CC): 4 counted by hand (the default parameter counts as a branch); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 4.0 from those two (4.3 before #251, when the unknown id had no test); threshold <= 10
 * - Caching: none
 */
export function removeGrouping(text, id, overlay = parseArch(text).overlay) {
  const g = groupingsOf(overlay).find((x) => x.id === id);
  if (!g) return text;
  const gone = [g, ...(g.share === 'deployment' ? scalesFor(overlay, `og:${id}`) : [])];
  return edit(text, gone.map((st) => replace(st, [])));
}

/**
 * Sets the fixed instance count of a service or unit, replacing its scale line and dropping duplicates, or appending one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): one parse only when the caller passes no overlay, plus one pass over the lines and the scale lines
 * - Cyclomatic Complexity (CC): 3 counted by hand (the default parameter counts as a branch); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 3.0 from those two; threshold <= 10
 * - Caching: none
 */
export function setScale(text, key, name, instances, overlay = parseArch(text).overlay) {
  const [current, ...extra] = scalesFor(overlay, key);
  if (!current) return append(text, scaleLine(name, instances));
  return edit(text, [replace(current, [scaleLine(current.target, instances)]), ...extra.map((st) => replace(st, []))]);
}

/**
 * Removes every scale line of a service or unit.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): one parse only when the caller passes no overlay, plus one pass over the lines and the scale lines
 * - Cyclomatic Complexity (CC): 2 counted by hand (the default parameter counts as a branch); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 from those two; threshold <= 10
 * - Caching: none
 */
export function removeScale(text, key, overlay = parseArch(text).overlay) {
  return edit(text, scalesFor(overlay, key).map((st) => replace(st, [])));
}

// A new model starts with no groupings or fixed counts; the style and any comments stay.
/**
 * Removes every grouping and scale line, keeping the style and comments.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): one parse only when the caller passes no overlay, plus one pass over the lines
 * - Cyclomatic Complexity (CC): 2 counted by hand (the default parameter counts as a branch); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 from those two; threshold <= 10
 * - Caching: none
 */
export function clearDeployment(text, overlay = parseArch(text).overlay) {
  return edit(text, [...groupingsOf(overlay), ...overlay.deploy.scales].map((st) => replace(st, [])));
}
