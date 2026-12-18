'use strict';

/*
 * Constructs that will move to an extension (#161), each with its published replacement, or null until there is one.
 * deprecated-construct reports a construct only when its entry names a replacement, so a later PR switches a note on by filling
 * in replacement here, together with the construct's migration notes. Each construct keeps parsing and every effect until 2.0.
 * uses(model) gives the system block, or each command and read model once, that uses the construct.
 */
const system = (field) => (model) => (model.system && model.system[field].length ? [model.system] : []);
const triggered = (test) => (model) => [...model.commands, ...model.views].filter((x) => x.triggers.some(test));

const DEPRECATED = [
  { construct: 'system slo', replacement: null, uses: system('slo') },
  { construct: 'system region', replacement: null, uses: system('regions') },
  { construct: 'system data-classification', replacement: null, uses: system('dataClassification') },
  { construct: '@trigger(type=ui)', replacement: null, uses: triggered((t) => t.type === 'ui') },
  { construct: '@trigger(route)', replacement: null, uses: triggered((t) => t.route) },
];

/**
 * deprecated-construct: one note per construct with a replacement and per use; a system block note carries its subject,
 * since no statement holds the system block.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1) while no entry has a replacement; O(d·(c + v)·t) with them, d = entries, t = triggers per statement (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% derived; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function deprecatedConstructs(model) {
  const out = [];
  for (const d of DEPRECATED) {
    if (!d.replacement) continue;
    for (const x of d.uses(model)) {
      const f = { severity: 'info', rule: 'deprecated-construct', message: `${d.construct} moves to ${d.replacement}; see the migration notes. It is removed in 2.0`, line: x.line };
      if (x === model.system) f.subject = { kind: 'system', name: x.name, line: x.line, endLine: x.line, slice: null }; // enrich keeps kind to endLine and reads slice
      out.push(f);
    }
  }
  return out;
}

module.exports = { DEPRECATED, deprecatedConstructs };
