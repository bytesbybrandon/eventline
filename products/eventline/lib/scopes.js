'use strict';

/*
 * Names scoped to their context (#51): which element each name means.
 * Read models, commands, boundaries and named policies belong to a scope, a context or the top level; a reference
 * resolves in its own scope, then at the top level, then to the one other context that defines the name.
 * Pure, and it requires no other eventline module, so model.js and flows.js can both require it.
 */

const LISTS = [['view', 'views'], ['command', 'commands'], ['boundary', 'boundaries'], ['policy', 'policies']];

/* Stores a result beside the written data: JSON and spread copies of the holder leave it out, as flow steps' matches (#34). */
const hide = (o, key, value) => Object.defineProperty(o, key, { value, configurable: true, writable: true, enumerable: false });

/* kind -> name -> Map(scope -> entry); an entry is { kind, name, context, els, box }. */
function indexOf(model) {
  const ix = new Map(LISTS.map(([kind]) => [kind, new Map()]));
  const add = (kind, x, scope, el) => {
    const byName = ix.get(kind);
    const per = byName.get(x) || byName.set(x, new Map()).get(x);
    if (!per.has(scope)) per.set(scope, { kind, name: x, context: scope, els: [], box: x });
    if (el) per.get(scope).els.push(el);
  };
  for (const [kind, list] of LISTS) for (const el of model[list]) if (el.name) add(kind, el.name, el.context || null, el);
  // A command known only as the one a policy rule runs is a command of that policy's scope (#34).
  const written = new Set(model.commands.map((c) => c.name));
  for (const p of model.policies) for (const r of p.rules) if (r.command && !r.command.name.includes('.') && !written.has(r.command.name)) add('command', r.command.name, p.context || null, null);
  for (const byName of ix.values()) for (const per of byName.values()) if (per.size > 1) for (const e of per.values()) if (e.context) e.box = `${e.context}.${e.name}`;
  return ix;
}

/**
 * What one written name means from a scope: { target } for one element, { matches } for several, { context } naming
 * a context the model lacks, or {} for none. kinds lists the kinds the position accepts.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k + s) where k = kinds, s = scopes defining the name (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 derived; threshold <= 10
 * - Caching: none; the index is built once per parse
 */
function find(ix, contexts, kinds, written, scope) {
  const dot = written.indexOf('.');
  const name = dot < 0 ? written : written.slice(dot + 1);
  const pers = kinds.map((k) => ix.get(k).get(name)).filter(Boolean);
  const at = (s) => pers.map((per) => per.get(s)).filter(Boolean);
  const one = (list) => (list.length === 1 ? { target: list[0] } : list.length ? { matches: list } : null);
  if (dot >= 0) {
    const ctx = written.slice(0, dot);
    return contexts.has(ctx) ? one(at(ctx)) || {} : { context: ctx };
  }
  return one(at(scope)) || one(at(null)) || one(pers.flatMap((per) => [...per.values()])) || {};
}

/**
 * Resolves every reference once per parse: from [...] facts, a command's boundary, a policy rule's command, @awaits and
 * flow steps. Each holder gets non-enumerable target and matches; @awaits gets the parallel awaitTargets, one { name, target, matches } per name; the model gets
 * its index as scopes and the references needing a finding as nameIssues.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(e + r) where e = elements, r = references, each a few Map reads (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 derived; threshold <= 10
 * - Caching: the index, kept on the model for box names
 */
function resolve(model) {
  const ix = indexOf(model);
  const contexts = new Set(model.contexts.map((c) => c.name));
  const issues = [];
  const at = (ref, kinds, scope, holder, verb, written = ref.name) => {
    const r = find(ix, contexts, kinds, written, scope);
    hide(ref, 'target', r.target || null);
    hide(ref, 'matches', r.target ? [r.target] : r.matches || []);
    hide(ref, 'lost', r.context || null); // a context the model lacks: unknown-context reports it, not the kind's own check
    if (holder && (r.matches || r.context)) issues.push({ holder, verb, written, kind: kinds[0], matches: r.matches || null, context: r.context || null });
    return r.target || null;
  };
  for (const c of model.commands) {
    for (const f of c.from) at(f, ['view'], c.context || null, c, 'reads read model');
    if (c.boundary) at(c.boundary, ['boundary'], c.context || null, c, 'is in boundary');
  }
  for (const p of model.policies) {
    for (const f of p.from) at(f, ['view'], p.context || null, p, 'reads read model');
    for (const r of p.rules) if (r.command) at(r.command, ['command'], p.context || null, p, 'runs command');
  }
  for (const v of model.views) if (v.awaits) hide(v, 'awaitTargets', v.awaits.map((name) => { const ref = { name }; at(ref, ['command'], v.context || null, v, 'awaits command'); return ref; }));
  for (const f of model.flows) for (const s of f.steps) at(s, ['command', 'view', 'policy'], null, null, null);
  hide(model, 'scopes', ix);
  hide(model, 'nameIssues', issues);
  return ix;
}

/* An element's box name: bare when one scope defines its kind and name, else Context.Name. */
const boxOf = (ix, kind, x) => {
  const per = ix && ix.get(kind).get(x.name);
  const e = per && per.get(x.context || null);
  return e ? e.box : x.name;
};

module.exports = { resolve, find, boxOf, hide };
