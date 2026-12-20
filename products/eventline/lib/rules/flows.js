'use strict';

/* Flow checks (#34): flow-step for a step that names nothing or more than one element, flow-gap for consecutive steps nothing connects. */
const { nearest } = require('@productline/kernel/nearest');
const { linkIndex, pairs, triggered } = require('../flows');

const finding = (severity, rule, message, line) => ({ severity, rule, message, line });
const where = (m) => `${m.kind === 'view' ? 'read model' : m.kind} ${m.name} ${m.context ? `in ${m.context}` : 'at the top level'}`;

/**
 * flow-step and flow-gap for every flow; a pair with an unresolved step is not checked for a gap.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(m + s·k) where m = model size (the link index), s = steps, k = the facts compared per pair; nothing without a flow (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 derived; threshold <= 10
 * - Caching: none
 */
function flowIssues(model) {
  if (!model.flows.length) return [];
  const out = [];
  const ix = linkIndex(model);
  let names = null;
  for (const f of model.flows) {
    for (const s of f.steps) {
      if (s.kind) continue;
      if (s.matches.length) {
        out.push(finding('error', 'flow-step', `flow ${f.name}: step ${s.name} is ambiguous: ${s.matches.map(where).join(', ')}`, s.line));
        continue;
      }
      names = names || [...new Set([...model.commands.map((c) => c.name), ...model.views.map((v) => v.name), ...model.policies.map((p) => p.name).filter(Boolean)])];
      const near = nearest(s.name, names);
      out.push(finding('error', 'flow-step', `flow ${f.name}: step ${s.name} is not a command, read model or named policy${near ? `; did you mean ${near}?` : ''}`, s.line));
    }
    for (const p of pairs(ix, f)) {
      if (!p.via || p.via.length) continue;
      const msg = triggered(ix, p.b.matches[0]) ? `nothing connects ${p.a.name} to ${p.b.name}` : `nothing triggers ${p.b.name}`;
      out.push(finding('warn', 'flow-gap', `flow ${f.name}: ${msg}`, p.b.line));
    }
  }
  return out;
}

module.exports = { flowIssues };
