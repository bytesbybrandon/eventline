'use strict';

const { scalar } = require('./output');
const Model = require('./model');
const scopes = require('./scopes');
const { nearest } = require('@productline/kernel/nearest');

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
      contexts: contextNames(model).length,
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

/* ---------- contexts (spec 072): the overview of a model by context, shared by both browser bundles ---------- */

/* The pseudo-context of statements written in no context, in a model that has contexts; no context can have this name. */
const OUTSIDE = '(outside any context)';

/**
 * Context names, each once, in the order of its first block (#072: a context written again is the same context).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k) where k = context blocks (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 derived; threshold <= 10
 * - Caching: none
 */
const contextNames = (model) => [...new Set(model.contexts.map((c) => c.name))];

/**
 * One context's attributes over all its blocks: the first description written, the first role that is not core
 * (the parser gives a block with no role core), and every block's publishes.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k + P) where k = context blocks, P = publishes entries (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function contextInfo(model, name) {
  const blocks = model.contexts.filter((c) => c.name === name);
  const told = blocks.find((c) => c.description);
  const role = blocks.find((c) => c.role && c.role !== 'core');
  return { description: told ? told.description : '', role: role ? role.role : 'core', publishes: [...new Set(blocks.flatMap((c) => c.publishes))] };
}

/* Where a statement belongs: its context, OUTSIDE when it has none. */
const placeOf = (x) => x.context || OUTSIDE;

/**
 * Each recorded event's first recording statement, commands and policies alike, by line (a folder model numbers its lines
 * across its files in file order): event name -> { line, context }. emittedBy entries carry no line, so this reads the statements.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·β·m + p·r·m) where β = branches, m = events per branch or rule, r = rules per policy (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none; callers build it once per call
 */
function recordLines(model) {
  const out = new Map();
  const note = (event, x) => { const was = out.get(event); if (!was || x.line < was.line) out.set(event, { line: x.line, context: placeOf(x) }); };
  for (const cmd of model.commands) for (const br of Model.recordings(cmd)) for (const em of br.emits) note(em.event, cmd);
  for (const pol of model.policies) for (const rule of pol.rules) for (const em of rule.emits) note(em.event, pol);
  return out;
}

/**
 * An event's one context: where it is first recorded, else, while nothing records it, where it is declared; '' when neither.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1) given recordLines (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function eventContext(event, records) {
  const rec = records.get(event.name);
  if (rec) return rec.context;
  return event.declared ? placeOf(event.declared) : '';
}

/**
 * The context a worker belongs to: its declaring context, else that of the first policy by line that runs it; null when no statement names it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(w + p·r) where w = workers, p·r = policy rules (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function workerContext(model, name) {
  const declared = model.workers.find((w) => w.name === name);
  if (declared) return placeOf(declared);
  const runs = model.policies.filter((p) => p.rules.some((r) => r.worker === name)).sort((a, b) => a.line - b.line)[0];
  return runs ? placeOf(runs) : null;
}

/**
 * The context of a name, as deps resolves it (#072 FR-012): a read model, command, boundary or named policy (bare or
 * Context.Name) by its scope, an event by eventContext, a worker by workerContext; '' with no contexts, for an ambiguous
 * bare name, or for a name that means nothing.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·β·m + p·r·m + w) for an event or worker; O(k) for an element (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 derived; threshold <= 10
 * - Caching: none
 */
function contextOf(model, name) {
  if (!model.contexts.length) return '';
  const hit = scopes.find(model.scopes, new Set(contextNames(model)), ['view', 'command', 'boundary', 'policy'], name, null);
  if (hit.target || hit.matches) return hit.target ? placeOf(hit.target) : '';
  const event = model.events.get(name);
  if (event) return eventContext(event, recordLines(model));
  return workerContext(model, name) || '';
}

/**
 * The ties between contexts: for each event in index order, every context that records it to every context that uses it,
 * with OUTSIDE for a statement in no context; { from, to, events } per ordered pair, in the order first seen, which is the
 * context map's arrow order.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(e·u·w) where e = events, u and w = recording and using contexts per event (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 derived; threshold <= 10
 * - Caching: none
 */
function contextTies(model) {
  const ties = new Map();
  if (!model.contexts.length) return [];
  for (const ev of model.events.values()) {
    const users = new Set(ev.consumedBy.map(placeOf));
    for (const from of new Set(ev.emittedBy.map(placeOf))) {
      for (const to of users) {
        if (from === to) continue;
        const key = `${from}>${to}`;
        (ties.get(key) || ties.set(key, { from, to, events: [] }).get(key)).events.push(ev.name);
      }
    }
  }
  return [...ties.values()];
}

/**
 * The overview of a model's contexts (#072 FR-009): one row per context name in first-block order, and a last row for
 * what is in no context when there is some; each with its counts and the contexts it uses events from and that use its events.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k·(c + v) + e + c·β·m + p·r·m + T·k) where k = context names, T = ties (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function contexts(model) {
  const names = contextNames(model);
  if ([...model.commands, ...model.views, ...model.policies].some((x) => !x.context) && names.length) names.push(OUTSIDE);
  const records = recordLines(model);
  const events = [...model.events.values()].map((e) => eventContext(e, records));
  const rows = names.map((name) => {
    const info = name === OUTSIDE ? { description: '', role: '' } : contextInfo(model, name);
    const own = (list) => list.filter((x) => placeOf(x) === name);
    return { name, role: info.role, description: info.description, commands: new Set(own(model.commands).map((c) => c.name)).size, readmodels: own(model.views).length, events: events.filter((c) => c === name).length, uses: [], usedBy: [] };
  });
  const row = new Map(rows.map((r) => [r.name, r]));
  for (const t of contextTies(model)) { row.get(t.to).uses.push(t.from); row.get(t.from).usedBy.push(t.to); }
  const order = (list) => [...new Set(list)].sort((a, b) => names.indexOf(a) - names.indexOf(b));
  for (const r of rows) { r.uses = order(r.uses); r.usedBy = order(r.usedBy); }
  return rows;
}

/**
 * A large model, which opens on its contexts (#072 FR-011): at least two context names and more than 60 names in all,
 * counting commands, read models, events, named policies and workers once each.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c + v + e + p·r + w) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 derived; threshold <= 10
 * - Caching: none
 */
function largeModel(model) {
  const names = new Set([
    ...model.commands.map((c) => `command:${Model.box(model, 'command', c)}`),
    ...model.views.map((v) => `view:${Model.box(model, 'view', v)}`),
    ...[...model.events.keys()].map((e) => `event:${e}`),
    ...model.policies.filter((p) => p.name).map((p) => `policy:${Model.box(model, 'policy', p)}`),
    ...[...model.workers.map((w) => w.name), ...Model.runWorkers(model)].map((w) => `worker:${w}`),
  ]);
  return contextNames(model).length >= 2 && names.size > 60;
}

/* An Error with a code, as render throws for a diagram it cannot draw. */
const failure = (code, message) => Object.assign(new Error(message), { code });

/**
 * Stops a diagram of one context that cannot be drawn (#072 FR-005, FR-010): links with a context, a model without
 * contexts, or a name that is not one of its contexts, matched exactly, with the nearest name as a suggestion.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k·n²) for nearest over k context names of length n, only when the name is unknown; O(k) otherwise (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 derived; threshold <= 10
 * - Caching: none
 */
function checkContext(model, opts = {}) {
  const name = opts.context;
  if (!name) return;
  if (opts.links) throw failure('CONTEXT_LINKS', '--links cannot be used with --context yet');
  const names = contextNames(model);
  if (!names.length) throw failure('NO_CONTEXTS', 'this model has no contexts; wrap statements in context Name { ... } to draw one');
  if (names.includes(name)) return;
  const near = nearest(name, names);
  throw failure('UNKNOWN_CONTEXT', `${name} is not a context of this model; ${near ? `did you mean ${near}? Its` : 'its'} contexts are ${names.join(', ')}`);
}

module.exports = { summarize, systemLines, countLines, serviceTeam, serviceKind, serviceAttributes, OUTSIDE, contextNames, contextInfo, recordLines, contextOf, contextTies, contexts, largeModel, checkContext };
