'use strict';

const Model = require('../model');

/* A box name (#51): bare, or Context.Name when two scopes define one name. */
const bx = (model, kind, x) => Model.box(model, kind, x);
const { serviceTeam, serviceKind } = require('../summary');
const { SERVICE_KINDS } = require('../keywords');

/*
 * System diagrams inferred from a model. Nothing here is invented: every box and
 * arrow traces to a statement in the file. Where the model is silent (topology,
 * which service hosts which command) the diagram says so instead of guessing.
 *
 *   context     the system, who uses it, what it depends on
 *   deployment  regions, each running the stack, with shards per boundary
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
const eventsOf = (cmd) => Model.recordings(cmd).flatMap((b) => b.emits.map((e) => e.event));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
/* How a read model keeps up, as its box says it: only what @update states. */
const modeOf = (view) => (view.update === 'inline' ? 'inline' : view.update === 'async' ? 'async projector' : '');

/**
 * The subtitle line from the system block.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(l + g + d) where l = SLOs, g = regions, d = data classifications (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function subtitle(model) {
  const s = model.system;
  if (!s) return '';
  return [s.slo.length ? `slo ${s.slo.join(', ')}` : '', s.regions.length ? `regions ${s.regions.join(', ')}` : '', s.dataClassification.length ? `data ${s.dataClassification.join(', ')}` : ''].filter(Boolean).join('   ·   ');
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

/**
 * Workers, with what triggers them and what they read, issue and emit.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(p·r·(f + m)) where p = policies, r = rules per policy, f = from reads, m = emits per rule; linear in policy size (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
function workersOf(model) {
  const w = new Map();
  for (const p of model.policies) {
    for (const r of p.rules) {
      if (!r.worker) continue;
      if (!w.has(r.worker)) w.set(r.worker, { triggers: [], schedules: [], reads: [], commands: [], emits: [] });
      const x = w.get(r.worker);
      if (p.trigger.event) x.triggers.push(p.trigger.event);
      else if (p.trigger.schedule) x.schedules.push(p.trigger.schedule);
      x.reads.push(...p.from.map(Model.refBox).filter(Boolean));
      if (r.command) x.commands.push(Model.refBox(r.command) || r.command.name);
      x.emits.push(...r.emits.map((e) => e.event));
    }
  }
  return w;
}

/**
 * Which boundaries feed each event, and which commands each boundary holds: built once per deployment diagram.
 * feedersOf maps an event to the indices, in model.boundaries order, of every boundary whose commands emit it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(b + c·β·m·k) where b = boundaries, c = commands, β = branches, m = emits per branch, k = boundaries sharing a name (1 in practice) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
function boundaryIndex(model) {
  const byName = new Map(); // by box name: one declaration per scope (#51)
  model.boundaries.forEach((b, i) => byName.set(bx(model, 'boundary', b), i));
  const commandsOf = new Map();
  const feedersOf = new Map();
  for (const c of model.commands) {
    const b = c.boundary && Model.refBox(c.boundary);
    if (!b) continue;
    commandsOf.set(b, [...(commandsOf.get(b) || []), bx(model, 'command', c)]);
    for (const e of eventsOf(c)) {
      if (!feedersOf.has(e)) feedersOf.set(e, new Set());
      if (byName.has(b)) feedersOf.get(e).add(byName.get(b));
    }
  }
  return { commandsOf, feedersOf };
}

/**
 * The live boundaries that feed any of these events, in model.boundaries order (so edges keep today's order).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s·k + k log k) where s = events, k = boundaries feeding them (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
function feeders(ctx, events) {
  if (!ctx.scoped) return [];
  const found = new Set(events.flatMap((e) => [...(ctx.index.feedersOf.get(e) || [])]));
  return [...found].sort((a, b) => a - b).filter((i) => ctx.isLive(i)).map((i) => ctx.model.boundaries[i]);
}

/**
 * "100 shards · in 2 regions · refuses writes when cut off": what a shard box says about its boundary, the stated @split last.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
const shardSub = (b, count) => {
  const cost = b.annotations.cost || {};
  const split = b.split ? `${b.split === 'refuse' ? 'refuses' : 'accepts'} writes when cut off` : '';
  return [cost.shardFanout ? `${cost.shardFanout} shards` : '', count > 1 ? `in ${count} regions` : 'this region only', split].filter(Boolean).join(' · ');
};

/**
 * One region's shard boxes, one per live boundary, each fed by the Command API.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(b) per region, plus the command names of each boundary (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function regionShards(ctx, r) {
  ctx.model.boundaries.forEach((b, i) => {
    if (!ctx.isLive(i)) return;
    const name = bx(ctx.model, 'boundary', b);
    ctx.add({ id: `shard:${name}`, label: `${name} shards`, sub: shardSub(b, Model.regionCount(b, ctx.regions)), kind: 'store' });
    ctx.edges.push({ from: `${r}:api`, to: `${r}:shard:${name}`, label: ctx.scoped ? short(ctx.index.commandsOf.get(name) || [], 2) : '' });
  });
}

/* Edges into one box: from each shard that feeds it, or from the Command API when none does. */
const feedEdges = (ctx, r, id, from) => {
  if (from.length) for (const b of from) ctx.edges.push({ from: `${r}:shard:${bx(ctx.model, 'boundary', b)}`, to: `${r}:${id}`, label: '' });
  else ctx.edges.push({ from: `${r}:api`, to: `${r}:${id}`, label: '' });
};

/**
 * One region's read model and worker boxes and the edges that feed them.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(v·s·k + w·t·k) per region where v = read models, s = sources, w = worker boxes (a service's spellings merged), t = triggers, k = feeding boundaries (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
function regionReaders(ctx, r) {
  for (const v of ctx.model.views) {
    const name = bx(ctx.model, 'view', v);
    ctx.add({ id: `view:${name}`, label: name, sub: modeOf(v) || 'read model', kind: 'cache' });
    feedEdges(ctx, r, `view:${name}`, feeders(ctx, v.sources.map((s) => s.name)));
  }
  for (const w of ctx.workers) {
    ctx.add({ id: `worker:${w.name}`, label: w.label, sub: w.sub, kind: w.kind });
    feedEdges(ctx, r, `worker:${w.name}`, feeders(ctx, w.triggers));
  }
}

/**
 * The worker boxes every region draws: a worker that is a declared service, in any spelling, is one box drawn as
 * that service under its first spelling, with the last spelling's first schedule on its line.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(w·s + t) where w = workers, s = declared services, t = triggers (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none; deployment() builds it once for all regions
 */
function regionWorkers(model, workers) {
  const out = new Map();
  for (const [name, w] of workers) {
    const svc = model.services.find((s) => s.name.toLowerCase() === name.toLowerCase());
    const key = svc ? `service:${svc.name.toLowerCase()}` : `worker:${name}`;
    if (!out.has(key)) out.set(key, svc ? { name, label: svc.name, kind: 'actor', triggers: [] } : { name, label: name, sub: 'async worker', kind: 'worker', triggers: [] });
    const box = out.get(key);
    box.triggers.push(...w.triggers);
    // the line is overwritten at each spelling, so the last spelling's first schedule shows
    if (svc) box.sub = serviceSub(svc, w.schedules[0]);
  }
  return [...out.values()];
}

/**
 * Builds the deployment diagram: one stack per region, shards per boundary.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·β·m + g·(b + v·s·k + w·t·k)) where g = regions, b = boundaries, c = commands, β = branches, m = emits, v = read models, s = sources per read model, w = workers, t = triggers per worker, k = boundaries feeding one event; linear in the boxes drawn (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: boundaryIndex and regionWorkers (O(w·s) for w workers and s services) are built once per call
 */
function deployment(model) {
  const regions = model.system ? model.system.regions : [];
  if (!regions.length) {
    const err = new Error('No regions declared. Add "region: a, b" to the system block to get a deployment diagram.');
    err.code = 'NO_REGIONS';
    throw err;
  }
  const nodes = [];
  const groups = [];
  const counts = model.boundaries.map((b) => Model.regionCount(b, regions.length));
  const ctx = { model, regions: regions.length, edges: [], index: boundaryIndex(model), scoped: model.commands.some((c) => c.boundary), workers: regionWorkers(model, workersOf(model)) };
  regions.forEach((region, ri) => {
    const r = slug(region);
    const members = [];
    ctx.add = (n) => { nodes.push({ ...n, id: `${r}:${n.id}` }); members.push(`${r}:${n.id}`); };
    ctx.isLive = (i) => ri < counts[i];
    ctx.add({ id: 'api', label: 'Command API', sub: 'stateless', kind: 'process' });
    regionShards(ctx, r);
    regionReaders(ctx, r);
    groups.push({ id: `region:${r}`, label: region, members });
  });
  const note = ctx.scoped
    ? 'Inferred: each region runs the full stack unless a boundary says @cost(regions=n).'
    : 'Inferred: each region runs the full stack. State "in Boundary(key)" on commands to see which shards feed which read models.';
  return { title: `${model.system.name} · deployment`, subtitle: `${subtitle(model)}   ·   ${note}`, direction: 'LR', stack: true, nodes, edges: ctx.edges, groups };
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
const BUILDERS = { context, deployment, contextmap: contextMap, flow: (model) => require('./flow').flow(model) };

module.exports = { BUILDERS, context, deployment, contextMap, short, subtitle };
