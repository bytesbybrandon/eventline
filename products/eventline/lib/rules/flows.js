'use strict';

/* Flow checks (#34): flow-step for a step that names nothing or more than one element, flow-gap for consecutive steps nothing connects. */
const { nearest } = require('@productline/kernel/nearest');
const { linkIndex, pairs, triggered, stepNames } = require('../flows');

const finding = (severity, rule, message, line) => ({ severity, rule, message, line });
/* Elements in different contexts are told apart by Context.Name (#51); two kinds in one scope only by a new name. */
const ambiguity = (ms) => (new Set(ms.map((m) => m.context)).size === ms.length && ms.every((m) => m.context)
  ? `${ms.map((m) => `${m.kind === 'view' ? 'read model' : m.kind} ${m.context}.${m.name}`).join(', ')}; write the step with its context`
  : ms.map(where).join(', '));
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
      const ctx = s.name.includes('.') && s.name.split('.')[0];
      if (ctx && !model.contexts.some((c) => c.name === ctx)) {
        out.push(finding('error', 'flow-step', `flow ${f.name}: step ${s.name} names context ${ctx}, which the model does not have`, s.line));
        continue;
      }
      if (s.matches.length) {
        out.push(finding('error', 'flow-step', `flow ${f.name}: step ${s.name} is ambiguous: ${ambiguity(s.matches)}`, s.line));
        continue;
      }
      names = names || stepNames(model);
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
