'use strict';

/*
 * Flows (#34): what each step names, and what connects one step to the next.
 * One implementation for the model's JSON, the check, the flow diagram, its links and the playground's highlight.
 * Pure: no file or network access. Model.finalize requires it only when a model has a flow.
 */
const Model = require('./model');

const listIn = (map, key) => map.get(key) || map.set(key, []).get(key);

/* Every name a step could mean, for the "did you mean" of an unknown step: commands, read models and named policies. */
const stepNames = (model) => [...new Set(['command', 'view', 'policy'].flatMap((k) => [...model.scopes.get(k).keys()]))];

/* Fills each step's kind and context from the resolution lib/scopes.js made in Model.finalize; an unknown or ambiguous step keeps null. */
function resolveSteps(model) {
  for (const f of model.flows) {
    for (const s of f.steps) {
      s.kind = s.target ? s.target.kind : null;
      s.context = s.target ? s.target.context : null;
    }
  }
}

/**
 * What connects one step to another, built once per model: events by the read models that fold them, policies by trigger
 * event, by the read models they read and by the commands they run.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(v·s + p·(f + r)) where s = sources per read model, f = from reads, r = rules (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 derived; threshold <= 10
 * - Caching: none
 */
function linkIndex(model) {
  const onEvent = new Map();
  const runners = new Map(); // command entry (lib/scopes.js) -> the rules that run it
  for (const p of model.policies) {
    if (p.trigger.event) listIn(onEvent, p.trigger.event).push(p);
    p.rules.forEach((r, i) => { if (r.command && r.command.target) listIn(runners, r.command.target).push({ p, i, r }); });
  }
  return { model, onEvent, runners };
}

/* The events a step records: every branch and always edge of a command's blocks, the events a policy's rules record directly. */
const records = (e) => new Set(e.kind === 'command' ? e.els.flatMap((c) => Model.recordings(c).flatMap((b) => b.emits.map((x) => x.event)))
  : e.kind === 'policy' ? e.els.flatMap((p) => p.rules.flatMap((r) => r.emits.map((x) => x.event))) : []);

/* The read model a from [...] fact names (an entry of lib/scopes.js), fed by A, or A itself: the connectors through it. */
function viaView(f, a, rec) {
  const v = f.target;
  if (!v) return [];
  if (a === v) return [{ label: 'reads', boxes: [] }];
  const out = [];
  for (const el of v.els) for (const s of el.sources) if (rec.has(s.name)) out.push({ label: s.name, boxes: [`evt:${s.name}`, `view:${v.box}`] });
  return out;
}

/* How policy p reacts to A: its trigger event is one A records, or a read model it reads is A or fed by A. */
const reacts = (ix, p, a, rec) => [
  ...(p.trigger.event && rec.has(p.trigger.event) ? [{ label: p.trigger.event, boxes: [`evt:${p.trigger.event}`] }] : []),
  ...p.from.flatMap((f) => viaView(f, a, rec)),
];

/**
 * What connects step A to the next step B (spec FR-005): a list of { label, boxes }, empty for a gap.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(e + k) where e = events A records and k = the facts, sources and runners of B it compares (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 derived; threshold <= 10
 * - Caching: none
 */
function connect(ix, a, b) {
  const rec = records(a);
  if (b.kind === 'view') return b.els.flatMap((v) => v.sources.filter((s) => rec.has(s.name)).map((s) => ({ label: s.name, boxes: [`evt:${s.name}`] })));
  if (b.kind === 'policy') return b.els.flatMap((p) => reacts(ix, p, a, rec));
  const out = [];
  if (a.kind === 'policy') for (const p of a.els) for (const r of p.rules) if (r.command && r.command.target === b) out.push({ label: 'runs', boxes: [] });
  for (const c of b.els) {
    for (const f of c.on) if (rec.has(f.name)) out.push({ label: f.name, boxes: [`evt:${f.name}`] });
    for (const f of c.from) out.push(...viaView(f, a, rec));
  }
  for (const { p, i, r } of ix.runners.get(b) || []) {
    if (a.kind === 'policy' && a.els.includes(p)) continue; // A runs B itself: counted above
    const via = reacts(ix, p, a, rec);
    if (via.length) out.push(...via, { label: p.name || Model.policyLabel(p), boxes: [Model.ruleBoxId(ix.model, p, r, i)] });
  }
  return out;
}

/* Whether anything in the model leads to B (spec FR-019): a command always has its actor or a policy that runs it. */
function triggered(ix, b) {
  const recorded = (name) => { const e = ix.model.events.get(name); return !!(e && e.emittedBy.length); };
  const fedView = (f) => !!f.target && f.target.els.some((v) => v.sources.some((s) => recorded(s.name)));
  if (b.kind === 'command') return true;
  if (b.kind === 'view') return b.els.some((v) => v.sources.some((s) => recorded(s.name)));
  return b.els.some((p) => !!p.trigger.schedule || (!!p.trigger.event && recorded(p.trigger.event)) || p.from.some(fedView));
}

/* A resolved step's box on the event model board. */
const boardBox = (s) => `${s.kind === 'command' ? 'cmd' : s.kind}:${s.target.box}`;

/* Each pair of consecutive steps of a flow with what connects them; null for a pair with an unresolved step. */
function pairs(ix, flow) {
  const out = [];
  for (let k = 1; k < flow.steps.length; k++) {
    const a = flow.steps[k - 1];
    const b = flow.steps[k];
    const ok = a.kind && b.kind;
    out.push({ a, b, k, via: ok ? connect(ix, a.matches[0], b.matches[0]) : null });
  }
  return out;
}

/* The board boxes to light for each flow: its steps and everything on the path between connected steps. */
function flowPaths(model) {
  const ix = linkIndex(model);
  const out = {};
  for (const f of model.flows) {
    const ids = new Set(f.steps.filter((s) => s.kind).map(boardBox));
    for (const p of pairs(ix, f)) for (const c of p.via || []) for (const id of c.boxes) ids.add(id);
    out[f.name] = [...ids];
  }
  return out;
}

module.exports = { stepNames, resolveSteps, linkIndex, connect, triggered, pairs, boardBox, flowPaths };
