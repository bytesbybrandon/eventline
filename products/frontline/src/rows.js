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
