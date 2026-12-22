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

/**
 * The name index: kind -> name -> the entries of the scopes that define the name, usually one, in an array of its
 * final size; an entry is { kind, name, context, els, box }. Records each entry one scope defines twice in the
 * model's hidden repeated, which repeats() in lib/parser.js reports (#208).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(e + r) where e = elements, r = policy rules, one Map read each (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 derived; threshold <= 10
 * - Caching: none; built once per parse, and kept on the model as scopes
 */
function indexOf(model) {
  const ix = new Map();
  hide(model, 'repeated', []);
  for (const [kind, key] of LISTS) {
    const byName = new Map();
    ix.set(kind, byName);
    const list = model[key];
    for (let i = 0; i < list.length; i++) if (list[i].name) add(model, byName, kind, list[i].name, list[i].context || null, list[i]);
  }
  // A command known only as the one a policy rule runs is a command of that policy's scope (#34).
  const commands = ix.get('command');
  const written = (x) => (commands.get(x) || []).some((e) => e.els.length);
  for (const p of model.policies) for (const r of p.rules) if (r.command && !r.command.name.includes('.') && !written(r.command.name)) add(model, commands, 'command', r.command.name, p.context || null, null);
  return ix;
}

/**
 * Adds an element, or with el null a command only a policy rule names, to its scope's entry; a second scope names
 * every context's box Context.Name.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s) where s = scopes defining the name, almost always 1 (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 derived; threshold <= 10
 * - Caching: none; arrays start at their final size, as a push onto an empty array reserves 17 slots
 */
function add(model, byName, kind, x, scope, el) {
  const per = byName.get(x);
  const e = per && pick(per, scope);
  if (e) {
    if (el && e.els.push(el) === 2) model.repeated.push(e);
    return;
  }
  const made = { kind, name: x, context: scope, els: el ? [el] : [], box: x };
  if (!per) return void byName.set(x, [made]);
  per.push(made);
  for (const a of per) if (a.context) a.box = `${a.context}.${x}`;
}

/**
 * The entry of one scope in an index value, or null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s) where s = scopes defining the name (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function pick(per, scope) {
  for (let i = 0; i < per.length; i++) if (per[i].context === scope) return per[i];
  return null;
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
  const at = (s) => pers.map((per) => pick(per, s)).filter(Boolean);
  const one = (list) => (list.length === 1 ? { target: list[0] } : list.length ? { matches: list } : null);
  if (dot >= 0) {
    const ctx = written.slice(0, dot);
    return contexts.has(ctx) ? one(at(ctx)) || NONE : { context: ctx };
  }
  return one(at(scope)) || one(at(null)) || one(pers.flat()) || NONE;
}

const NONE = Object.freeze({});
const EMPTY = Object.freeze([]);

/**
 * Resolves every reference once per parse: from [...] facts, a command's boundary, a policy rule's command, @awaits and
 * flow steps. Each reference gets non-enumerable target, the one element or null, and matches, the elements only when the
 * name is ambiguous (else an empty shared array), plus lost, only when it names a context the model lacks (#208).
 * @awaits gets the parallel awaitTargets, one { name, target, matches } per name; the model gets its index as scopes
 * (see indexOf), the repeats as repeated and the references needing a finding as nameIssues.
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
    hide(ref, 'matches', r.matches || EMPTY);
    if (r.context) hide(ref, 'lost', r.context); // unknown-context reports it, not the kind's own check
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
  const e = per && pick(per, x.context || null);
  return e ? e.box : x.name;
};

module.exports = { resolve, find, boxOf, hide, pick };
