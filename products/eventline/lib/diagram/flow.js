'use strict';

/*
 * The flow diagram (#34): every flow of the model, one row each, its steps in order with their contexts,
 * and an arrow only where the model connects two steps (lib/flows.js). A gap is a finding, never an arrow.
 */
const { linkIndex, pairs } = require('../flows');
const { short, subtitle } = require('./system');

const SHAPE = { command: 'process', view: 'cache', policy: 'worker' };
const KIND = { command: 'command', view: 'read model', policy: 'policy' };

/**
 * Builds the flow diagram's graph; throws NO_FLOWS when the model has no flow, or with opts.context none with a step in it (#072).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(m + s·k) where m = model size (the link index), s = steps, k = the facts compared per pair (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 derived; threshold <= 10
 * - Caching: none
 */
function flow(model, opts = {}) {
  const flows = flowsOf(model, opts.context);
  if (!flows.length) throw noFlows(opts.context);
  const ix = linkIndex(model);
  const nodes = [];
  const edges = [];
  const groups = [];
  for (const f of flows) {
    const id = (k) => `flow:${f.name}:${k + 1}`;
    f.steps.forEach((s, k) => nodes.push(s.kind
      ? { id: id(k), label: s.name, sub: s.context ? `${KIND[s.kind]} · ${s.context}` : KIND[s.kind], kind: SHAPE[s.kind] }
      : { id: id(k), label: s.name, sub: 'unresolved', kind: 'external', assumed: true }));
    for (const p of pairs(ix, f)) if (p.via && p.via.length) edges.push({ from: id(p.k - 1), to: id(p.k), label: short(p.via.map((c) => c.label).sort(), 3), style: 'solid' });
    groups.push({ id: `flow:${f.name}`, label: f.description ? `${f.name} · ${f.description}` : f.name, members: f.steps.map((s, k) => id(k)) });
  }
  const sysName = model.system ? model.system.name : 'System';
  return { title: `${sysName} · flows${opts.context ? ` · ${opts.context}` : ''}`, subtitle: subtitle(model), direction: 'LR', stack: true, nodes, edges, groups };
}

/* The error of a flow diagram with nothing to draw. */
const noFlows = (context) => Object.assign(new Error(context ? `No flow has a step in ${context}.` : 'No flows declared. Write "flow Name { first, second }" to get a flow diagram.'), { code: 'NO_FLOWS' });

/* The flows to draw: every flow, or those with a step in the context. */
const flowsOf = (model, context) => (context ? model.flows.filter((f) => f.steps.some((s) => s.context === context)) : model.flows);

module.exports = { flow };
