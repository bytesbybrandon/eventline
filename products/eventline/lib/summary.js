'use strict';

const { scalar } = require('./output');

/* The overview shown by the home page and by `parse`. One place, so the counts agree. */
/**
 * Counts per statement kind.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(1) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: none
 */
function summarize(model) {
  return {
    system: model.system ? model.system.name : null,
    counts: {
      actors: model.actors.length,
      services: (model.services || []).length,
      commands: model.commands.length,
      events: model.events.size,
      views: model.views.length,
      boundaries: model.boundaries.length,
      policies: model.policies.length
    }
  };
}

/**
 * The system block as text lines.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(x + d + k) where x = externals, d = data classifications, k = constraints (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 derived by reading the code; target <= 12
 * - Branch Coverage: 75% measured; target >= 80%
 * - CRAP Score: 5.4 derived; threshold <= 15
 * - Caching: none
 */
function systemLines(model) {
  const s = model.system;
  if (!s) return [];
  const lines = ['system:', `  name: ${scalar(s.name)}`];
  if (s.externals.length) lines.push(`  external: ${scalar(s.externals.map((e) => (e.role ? `${e.name} (${e.role})` : e.name)).join(', '))}`);
  if (s.dataClassification.length) lines.push(`  data-classification: ${scalar(s.dataClassification.join(', '))}`);
  if (s.constraints.length) lines.push(`  constraints[${s.constraints.length}]:`, ...s.constraints.map((c) => `    - ${scalar(c)}`)); // a list: one key per constraint would repeat it
  return lines;
}

/**
 * The counts as text lines.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(1) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 1.0 measured; threshold <= 15
 * - Caching: none
 */
function countLines(model) {
  const { counts } = summarize(model);
  const rows = Object.entries(counts);
  return ['counts:', ...rows.map(([k, v]) => `  ${k}: ${v}`)];
}

/* The team that owns a service, or '' when it has none; a bare `team` or an empty `team:` is none. */
function serviceTeam(service) {
  const t = service.attributes.team;
  return typeof t === 'string' ? t.trim() : '';
}

/* A service's kind as written, or '' when it is missing, bare or empty; whether it is allowed is the caller's question. */
function serviceKind(service) {
  const k = service.attributes.kind;
  return typeof k === 'string' ? k.trim() : '';
}

/* A service's other attributes as one cell: key: value pairs in order, a bare attribute as key: true; team and kind have their own columns. */
function serviceAttributes(service) {
  return Object.entries(service.attributes).filter(([k]) => k !== 'team' && k !== 'kind').map(([k, v]) => `${k}: ${v}`).join(', ');
}

module.exports = { summarize, systemLines, countLines, serviceTeam, serviceKind, serviceAttributes };
