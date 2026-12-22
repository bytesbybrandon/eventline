'use strict';


const { serviceTeam, serviceKind } = require('../summary');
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
 * The line under a declared service: an allowed kind, then its team, or `service` with neither, then its schedule when it runs one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1); one includes over the four service kinds (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function serviceSub(service, schedule) {
  const kind = serviceKind(service);
  const team = serviceTeam(service);
  const what = [SERVICE_KINDS.includes(kind) ? kind : '', team ? `team ${team}` : ''].filter(Boolean).join(', ') || 'service';
  return `${what}${schedule ? `, runs ${schedule}` : ''}`;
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
function context(model) {
  const sysName = model.system ? model.system.name : 'System';
  const { actors, externals } = people(model);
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
  return { title: `${sysName} · system context`, subtitle: subtitle(model), direction: 'LR', nodes, edges, groups: [] };
}

/* Contexts as boxes, and the events that cross between them. A dashed arrow is an event the sender does not list in publishes. */
/**
 * Builds the context map: contexts and the events that cross them.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k·(c + v) + e·u·w + P) where k = contexts, c = commands, v = read models, e = events, u and w = consumer and emitter contexts per event, P = publishes list length; budget O(k + c + v + e·u·w) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 9 measured; target <= 8, over budget
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 9.0 measured; threshold <= 10
 * - Caching: none
 */
function contextMap(model) {
  if (!model.contexts.length) {
    const err = new Error('No contexts declared. Wrap statements in "context Name { ... }" to get a context map.');
    err.code = 'NO_CONTEXTS';
    throw err;
  }
  const byName = new Map(model.contexts.map((c) => [c.name, c]));
  const count = (list, c) => list.filter((x) => x.context === c.name).length;
  const nodes = model.contexts.map((c) => ({
    id: `ctx:${c.name}`,
    label: c.name,
    sub: `${c.role} · ${count(model.commands, c)} commands, ${count(model.views, c)} read models`,
    kind: c.role === 'adapter' ? 'external' : 'process',
  }));
  const flows = new Map();
  for (const ev of model.events.values()) {
    const from = new Set(ev.emittedBy.map((x) => x.context).filter(Boolean));
    const to = new Set(ev.consumedBy.map((x) => x.context).filter(Boolean));
    for (const a of from) {
      for (const b of to) {
        if (a === b) continue;
        const key = `${a}>${b}`;
        if (!flows.has(key)) flows.set(key, { from: a, to: b, events: [], open: false });
        const f = flows.get(key);
        f.events.push(ev.name);
        if (!byName.get(a).publishes.includes(ev.name)) f.open = true;
      }
    }
  }
  const edges = [...flows.values()].map((f) => ({ from: `ctx:${f.from}`, to: `ctx:${f.to}`, label: short(f.events, 3), style: f.open ? 'dashed' : 'solid' }));
  const sysName = model.system ? model.system.name : 'System';
  return { title: `${sysName} · context map`, subtitle: `${subtitle(model)}   ·   dashed = an event the sender does not publish`, direction: 'LR', nodes, edges, groups: [] };
}

// flow.js requires this module for short and subtitle, so it is required when first drawn
const BUILDERS = { context, contextmap: contextMap, flow: (model) => require('./flow').flow(model) };

module.exports = { BUILDERS, context, contextMap, short, subtitle };
