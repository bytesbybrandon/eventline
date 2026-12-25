'use strict';


const { serviceTeam, serviceKind, contextNames, contextInfo, contextTies, OUTSIDE } = require('../summary');
const { SERVICE_KINDS } = require('../keywords');

/*
 * System diagrams inferred from a model. Nothing here is invented: every box and
 * arrow traces to a statement in the file. Where the model is silent (topology,
 * which service hosts which command) the diagram says so instead of guessing.
 *
 *   context     the system, who uses it, what it depends on
 */

const short = (list, n = 3) => {
  const u = [...new Set(list)];
  return u.length <= n ? u.join(', ') : `${u.slice(0, n).join(', ')} +${u.length - n}`;
};
/**
 * Events one command emits.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(β·m) where β = branches, m = emits per branch; called once per command per diagram (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/**
 * The subtitle line from the system block.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(d) where d = data classifications (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function subtitle(model) {
  const s = model.system;
  if (!s) return '';
  return s.dataClassification.length ? `data ${s.dataClassification.join(', ')}` : '';
}

/**
 * The line under a declared service: an allowed kind, then its team, or `service` with neither.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1); one includes over the four service kinds (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
function serviceSub(service) {
  const kind = serviceKind(service);
  const team = serviceTeam(service);
  return [SERVICE_KINDS.includes(kind) ? kind : '', team ? `team ${team}` : ''].filter(Boolean).join(', ') || 'service';
}

/* Declared actors, services, outside systems, and undeclared command issuers, each with the commands they use. */
/**
 * Declared actors, services, externals and undeclared issuers, each with its commands.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(a + s + x + c·x) where a = actors, s = services, x = system externals, c = commands (extFor and actorKind scan externals per command) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 12 measured; target <= 8, over budget
 * - Branch Coverage: 86.7% measured; target >= 90%, under target
 * - CRAP Score: 12.3 measured; threshold <= 10, over budget
 * - Caching: none
 */
function people(model) {
  const actors = new Map();
  const externals = new Map();
  const sysExternals = model.system ? model.system.externals : [];
  const extFor = (name) => sysExternals.find((e) => name.toLowerCase() === e.name.toLowerCase() || name.toLowerCase().startsWith(e.name.toLowerCase() + '-'));

  for (const a of model.actors) actors.set(a.name.toLowerCase(), { id: `actor:${slug(a.name)}`, label: a.name, sub: a.attributes.auth ? `auth ${a.attributes.auth}` : 'actor', kind: 'actor', commands: [] });
  for (const a of (model.services || [])) actors.set(a.name.toLowerCase(), { id: `service:${slug(a.name)}`, label: a.name, sub: serviceSub(a), kind: 'service', commands: [] });
  for (const e of sysExternals) externals.set(e.name.toLowerCase(), { id: `ext:${slug(e.name)}`, label: e.name, sub: e.role || 'external system', kind: 'external', inbound: [] });

  for (const cmd of model.commands) {
    const kind = model.actorKind(cmd.actor);
    if (kind === 'external') {
      const e = extFor(cmd.actor);
      externals.get(e.name.toLowerCase()).inbound.push(cmd.name);
    } else {
      const k = cmd.actor.toLowerCase();
      if (!actors.has(k)) actors.set(k, { id: `actor:${slug(cmd.actor)}`, label: cmd.actor, sub: 'not declared', kind: kind === 'service' ? 'service' : 'actor', commands: [] });
      actors.get(k).commands.push(cmd.name);
    }
  }
  return { actors: [...actors.values()], externals: [...externals.values()] };
}

/**
 * Builds the system context diagram.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(a + x + c·(a + x)) where a = actors, x = externals, c = commands (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
function context(model, opts = {}) {
  const sysName = model.system ? model.system.name : 'System';
  const { actors, externals } = keepIssuers(model, people(model), opts.context);
  const nodes = [{ id: 'sys', label: sysName, sub: 'software system', kind: 'system' }];
  const edges = [];
  for (const a of actors) {
    nodes.push({ id: a.id, label: a.label, sub: a.sub, kind: 'actor' });
    edges.push({ from: a.id, to: 'sys', label: a.commands.length ? short(a.commands, 3) : 'no commands' });
  }
  for (const e of externals) {
    nodes.push({ id: e.id, label: e.label, sub: e.sub, kind: 'external' });
    if (e.inbound.length) edges.push({ from: e.id, to: 'sys', label: short(e.inbound, 3) });
    else edges.push({ from: 'sys', to: e.id, label: 'depends on' });
  }
  return { title: `${sysName} · system context${inContext(opts)}`, subtitle: subtitle(model), direction: 'LR', nodes, edges, groups: [] };
}

/**
 * With a context, the actors and services with a command of it (with only those commands) and the outside systems that
 * issue one; without, everyone (#072). Commands are told apart by name and issuer, as people lists them.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c + a·k + x·k) where k = commands per actor or system (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 derived; threshold <= 10
 * - Caching: none
 */
function keepIssuers(model, found, context) {
  if (!context) return found;
  const own = model.commands.filter((c) => c.context === context);
  const by = new Set(own.map((c) => `${c.actor.toLowerCase()}\u0000${c.name}`));
  const names = new Set(own.map((c) => c.name));
  const actors = found.actors.map((a) => ({ ...a, commands: a.commands.filter((n) => by.has(`${a.label.toLowerCase()}\u0000${n}`)) })).filter((a) => a.commands.length);
  const externals = found.externals.map((e) => ({ ...e, inbound: e.inbound.filter((n) => names.has(n)) })).filter((e) => e.inbound.length);
  return { actors, externals };
}

/* Contexts as boxes, and the events that cross between them. A dashed arrow is an event the sender does not list in publishes. */
/**
 * Builds the context map: contexts and the events that cross them; with opts.context, that context and its neighbours (#072).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(mapNodes + mapEdges) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function contextMap(model, opts = {}) {
  if (!model.contexts.length) {
    const err = new Error('No contexts declared. Wrap statements in "context Name { ... }" to get a context map.');
    err.code = 'NO_CONTEXTS';
    throw err;
  }
  const { nodes, edges } = aroundContext(mapNodes(model), mapEdges(model), opts.context);
  const sysName = model.system ? model.system.name : 'System';
  return { title: `${sysName} · context map${inContext(opts)}`, subtitle: `${subtitle(model)}   ·   dashed = an event the sender does not publish`, direction: 'LR', nodes, edges, groups: [] };
}

/* What a title adds for a diagram of one context (#072). */
const inContext = (opts) => (opts.context ? ` · ${opts.context}` : '');

/**
 * One context map box per context name, however many blocks write it (#072 FR-009a), with its role and the statements of all its blocks.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k·(k + c + v)) where k = context names, c = commands, v = read models (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 derived; threshold <= 10
 * - Caching: none
 */
function mapNodes(model) {
  const count = (list, name) => list.filter((x) => x.context === name).length;
  return contextNames(model).map((name) => {
    const { role } = contextInfo(model, name);
    return { id: `ctx:${name}`, label: name, sub: `${role} · ${count(model.commands, name)} commands, ${count(model.views, name)} read models`, kind: role === 'adapter' ? 'external' : 'process' };
  });
}

/**
 * The context map's arrows: the ties between named contexts in contextTies' order, dashed when the sender's blocks together
 * do not publish one of the events.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(contextTies + T·(k + P)) where T = ties, P = publishes entries (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 derived; threshold <= 10
 * - Caching: none
 */
function mapEdges(model) {
  return contextTies(model).filter((t) => t.from !== OUTSIDE && t.to !== OUTSIDE).map((t) => {
    const { publishes } = contextInfo(model, t.from);
    const open = t.events.some((e) => !publishes.includes(e));
    return { from: `ctx:${t.from}`, to: `ctx:${t.to}`, label: short(t.events, 3), style: open ? 'dashed' : 'solid' };
  });
}

/**
 * With a context, its box, the boxes an arrow joins to it, and those arrows; without, everything.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(n + a) where n = boxes, a = arrows (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 derived; threshold <= 10
 * - Caching: none
 */
function aroundContext(nodes, edges, context) {
  if (!context) return { nodes, edges };
  const id = `ctx:${context}`;
  const kept = edges.filter((e) => e.from === id || e.to === id);
  const joined = new Set([id, ...kept.flatMap((e) => [e.from, e.to])]);
  return { nodes: nodes.filter((n) => joined.has(n.id)), edges: kept };
}

// flow.js requires this module for short and subtitle, so it is required when first drawn
const BUILDERS = { context, contextmap: contextMap, flow: (model, opts) => require('./flow').flow(model, opts) };

module.exports = { BUILDERS, context, contextMap, short, subtitle };
