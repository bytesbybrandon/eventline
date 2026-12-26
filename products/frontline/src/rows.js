// The rows frontline-axi prints and the app shows (spec 075 FR-001), moved unchanged from bin/cli.mjs so both build them from one copy.

// C3: an error counts, and fails check, only when check() did not mark it accepted (eventline-axi validate's rule).
export const isError = (f) => f.severity === 'error' && !f.accepted;
const lineOf = (line) => (typeof line === 'number' ? line : null);
// An accepted finding reads as eventline-axi validate shows it: severity accepted and the reason after the message.
export const shown = (f) => (f.accepted ? { ...f, severity: 'accepted', message: `${f.message} (accepted: ${f.accepted.reason})` } : f);

/** The home view's numbers (spec 073 FR-017): screens, coverage findings, other gaps and findings by severity. */
export function countsOf(r) {
  const live = r.findings.filter((f) => !f.accepted);
  const stated = r.screens.filter((s) => s.stated).length;
  return {
    stated_screens: stated, suggested_screens: r.screens.length - stated,
    coverage: r.coverage.reduce((n, i) => n + i.findings.length, 0), gaps: r.otherGaps.length,
    errors: live.filter(isError).length, warnings: live.filter((f) => f.severity === 'warn').length, infos: live.filter((f) => f.severity === 'info').length,
  };
}

/** The screens, the @trigger lines of the suggested ones, and the elements with no screen (spec 073 FR-018). */
export function screenRows(r) {
  const screens = r.screens.map((s) => ({ name: s.name, kind: s.stated ? 'stated' : 'suggested', used_by: s.actors.map((a) => a.name).join(', '), parts: s.parts.length }));
  const copy = r.screens.filter((s) => !s.stated).flatMap((s) => (s.copy || []).map((trigger) => ({ screen: s.name, trigger })));
  const noScreen = r.noScreen.map((n) => ({ name: n.name, by: n.by, line: lineOf(n.line) }));
  return { screens, copy, noScreen };
}

/** check's rows, in the report's order: coverage items, other gaps, then check()'s findings (spec 073 FR-019). */
export function findingRows(r) {
  const coverage = r.coverage.flatMap((i) => i.findings.map((f) => ({ kind: 'coverage', severity: 'info', rule: i.id, message: f.message, line: lineOf(f.line) })));
  const gaps = r.otherGaps.map((g) => ({ kind: 'gap', severity: 'info', rule: g.id, message: g.message, line: lineOf(g.line) }));
  const found = r.findings.map(shown).map((f) => ({ kind: 'finding', severity: f.severity, rule: f.rule, message: f.message, line: lineOf(f.line) }));
  return [...coverage, ...gaps, ...found];
}

/**
 * play's rows: one for each flow of flowsOf(r), and one for each of its stops (spec 080 FR-007).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(z) where z = what the stops hold
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 4; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 4.0 measured; threshold <= 15
 * - Caching: none
 */
export function flowRows(flows) {
  const list = (names) => names.join(', ') || null;
  return {
    flows: flows.map((f) => ({ name: f.name, stops: f.stops.length, screens: f.screens.length, people: list(f.people), line: f.line })),
    stops: flows.flatMap((f) => f.stops.map((s, i) => ({
      flow: f.name, stop: i + 1, screen: s.screen && (s.stated ? s.screen : `${s.screen} (suggested)`), who: list(s.who), sees: list(s.sees),
      press: s.press, records: list(s.records), gap: s.gaps.map((g) => g.text).join('; ') || null,
    }))),
  };
}
