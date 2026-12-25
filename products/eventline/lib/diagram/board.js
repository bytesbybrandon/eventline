'use strict';

/*
 * Event Modeling board, derived from a model.
 *
 * Three rows, top to bottom, as on a classic Event Modeling board:
 *   ACTOR                 actors, timers, and processors (workers, named policies and unnamed automations)
 *   COMMAND · READ MODEL  commands and read models, sharing the timeline
 *   EVENT                 events
 * Time runs left to right. The model has no explicit timeline, so order comes from
 * causality: a command that reads events another command emits comes after it.
 *
 * Layout, as on a hand-drawn board:
 *   - each command owns a column; its actor sits above it
 *   - the events it emits hang beneath it as a small tree
 *   - a read model sits right of the latest event that feeds it, or just before its first reader when no event box feeds it
 *   - an event wakes a processor through a read model the policy reads with from [...]
 *     when one is fed by it; otherwise, under core, straight, and under workshop,
 *     eventmodeling and slicerm through an implied to-do read model
 *   - a processor sits right of what it reads, and the command or events it
 *     produces sit right of the processor
 *   - a command decides from the events in its on [...] with dotted arrows; facts with no box are a note
 *   - an arrow never runs back in time: a box used left of its place is drawn again there as a repeat,
 *     and a box produced right of its place is repeated just right of what produces it
 *
 * Slices follow the four Event Modeling patterns the README maps one to one:
 *   state change, state view, automation, translation.
 */

const Model = require('../model');
const { listOf, resolve, todo } = require('../rules/profiles');
const { OUTSIDE, checkContext } = require('../summary');

const LANES = ['actor', 'command', 'event'];
const LANE_LABELS = { actor: 'ACTOR', command: 'COMMAND · READ MODEL', event: 'EVENT' };
const clip = (s, n = 34) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/* "AuditScreen > Fail button": the thing someone uses, and the part of it. */
const triggerLabel = (t) => `${t.name || 'unnamed'}${t.part ? ` > ${t.part}` : ''}`;

/* Whether a policy needs an implied read model: Model.needsImpliedReadModel, shared with the automation-reads-event rule (#161). */
const { needsImpliedReadModel } = Model;

/**
 * One entry per command name; a second block with the same name is a variant (for example a fallback path, or another
 * actor calling the same command, #62) and contributes more facts and branches. Each distinct actor, compared without
 * case, is one caller in source order, with its own triggers, parameter lists and lines.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·(β + f + k)) where c = commands, β = branches, f = facts, k = parameters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 12 measured; target <= 8, over budget (12 on main too)
 * - Branch Coverage: 72.7% measured; target >= 90%, under budget
 * - CRAP Score: 14.9 measured; threshold <= 10, over budget (18.9 on main)
 * - Caching: none
 */
function commandGroups(model, part) {
  const groups = new Map();
  const bEvents = Model.boundaryEvents(model);
  for (const cmd of part.commands) {
    const box = Model.box(model, 'command', cmd); // one box per command; one name in two contexts is two (#51)
    if (!groups.has(box)) groups.set(box, { ranges: [], actor: cmd.actor, name: box, params: cmd.params, paramDefs: cmd.paramDefs, boundary: cmd.boundary, bindings: [], on: [], from: [], branches: [], notes: [], triggers: [], annotations: {}, line: cmd.line, outside: new Set(), appendNotes: [], returnsNotes: [], callers: new Map() });
    const g = groups.get(box);
    callerOf(g, cmd);
    g.ranges.push([cmd.line, cmd.endLine]);
    g.on.push(...cmd.on);
    appendOf(g, cmd, bEvents);
    const ret = `returns ${Model.responseText(cmd, clip(Model.returnsText(cmd), 40))}`; // only the alternatives are clipped
    if (ret !== 'returns ' && !g.returnsNotes.includes(ret)) g.returnsNotes.push(ret); // one per line, repeats dropped
    g.from.push(...cmd.from);
    g.branches.push(...Model.recordings(cmd));
    g.notes.push(...(cmd.notes || []));
    g.triggers.push(...(cmd.triggers || []));
    if (!g.source && cmd.source) g.source = cmd.source;
    g.annotations = { ...g.annotations, ...(cmd.annotations || {}) };
    if (!g.boundary && cmd.boundary) g.boundary = cmd.boundary;
    addBinding(g, cmd);
  }
  return [...groups.values()];
}

/**
 * Adds a declaration to its caller: one per actor without case, holding its triggers, its distinct parameter lists and its lines.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(t + k) where t = triggers, k = parameters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
function callerOf(g, cmd) {
  const key = cmd.actor.toLowerCase();
  if (!g.callers.has(key)) g.callers.set(key, { actor: cmd.actor, triggers: [], lists: new Map(), lines: [] });
  const c = g.callers.get(key);
  c.triggers.push(...cmd.triggers);
  c.lists.set(Model.paramKey(cmd), cmd.params);
  c.lines.push(cmd.line);
}

/* Dependency order: a command comes after the commands whose events or views it reads.
   Ties keep source order, with commands of one boundary kept together. */
function orderCommands(model, part, cmds) {
  const emittedBy = new Map();
  cmds.forEach((c, i) => c.branches.forEach((b) => b.emits.forEach((e) => { if (!emittedBy.has(e.event)) emittedBy.set(e.event, new Set()); emittedBy.get(e.event).add(i); })));
  const viewFeeders = new Map(part.views.map((v) => [Model.box(model, 'view', v), new Set(v.sources.flatMap((s) => [...(emittedBy.get(s.name) || [])]))]));
  const deps = cmds.map((c, i) => {
    const d = new Set();
    for (const f of c.on) (emittedBy.get(f.name) || []).forEach((j) => j !== i && d.add(j));
    for (const f of c.from) (viewFeeders.get(Model.refBox(f)) || []).forEach((j) => j !== i && d.add(j));
    return d;
  });
  const depth = new Array(cmds.length).fill(-1);
  const walk = (i, stack) => {
    if (depth[i] >= 0) return depth[i];
    if (stack.has(i)) return 0; // a loop: ignore the edge that closes it
    stack.add(i);
    depth[i] = 1 + Math.max(-1, ...[...deps[i]].map((j) => walk(j, stack)));
    stack.delete(i);
    return depth[i];
  };
  cmds.forEach((_, i) => walk(i, new Set()));
  const bFirst = new Map();
  const bk = (c) => c.boundary && Model.refBox(c.boundary);
  cmds.forEach((c, i) => { if (bk(c) && !bFirst.has(bk(c))) bFirst.set(bk(c), i); });
  return cmds.map((c, i) => ({ c, i })).sort((a, b) => depth[a.i] - depth[b.i] || (bFirst.get(bk(a.c)) ?? a.i) - (bFirst.get(bk(b.c)) ?? b.i) || a.i - b.i).map((x) => x.c);
}

/**
 * The board's grid: boxes by id, arrows, slices, and which lane and column cells are taken.
 * Columns are live: next() inserts a column and shifts every later box right, so callers read n.col after placing, never before.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: put, free, bump and addEdge O(1) amortized (addEdge keeps a key set); next O(N + C) when it inserts, where N = boxes, C = columns times lanes (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function grid() {
  const g = { nodes: new Map(), edges: [], slices: [], occupied: new Map(), colOf: new Map(), end: 0 }; // occupied: lane -> rows used per column; end: first column past everything placed
  const edgeKeys = new Set();
  g.addEdge = (from, to, kind, label = '') => {
    const key = `${from}\u0000${to}\u0000${kind}\u0000${label}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    g.edges.push({ from, to, kind, label });
  };
  const cells = (lane) => g.occupied.get(lane) || g.occupied.set(lane, []).get(lane);
  g.taken = (lane, col) => !!cells(lane)[col];
  g.free = (lane, from) => { let c = Math.max(0, from); while (g.taken(lane, c)) c++; return c; };
  g.put = (id, lane, label, col, extra = {}) => {
    if (g.nodes.has(id)) return g.nodes.get(id);
    const row = cells(lane)[col] || 0;
    cells(lane)[col] = row + 1;
    const n = { id, lane, label, col, row, ...extra };
    g.nodes.set(id, n);
    g.colOf.set(id, col);
    return n;
  };
  g.bump = (c) => { g.end = Math.max(g.end, c + 1); };
  /* A new empty column at `at`: every box and taken cell from there on shifts right, so time still reads left to right. */
  g.insert = (at) => {
    for (const n of g.nodes.values()) if (n.col >= at) { n.col++; g.colOf.set(n.id, n.col); }
    for (const row of g.occupied.values()) if (at < row.length) row.splice(at, 0, 0);
    if (at < g.end) g.end++;
  };
  /* The column right after `col` in `lane`: used as is when free there, otherwise a new column is inserted there. */
  g.next = (lane, col) => {
    const at = col + 1;
    if (g.taken(lane, at)) g.insert(at);
    return at;
  };
  return g;
}

/* What the phases look up about events, read models and actors, built once. */
function lookups(model, part) {
  const views = new Map();
  for (const v of model.views) views.set(Model.box(model, 'view', v), v);
  const actors = new Map();
  for (const a of model.actors) if (!actors.has(a.name.toLowerCase())) actors.set(a.name.toLowerCase(), a);
  const assumed = (name) => !(model.events.get(name) || { emittedBy: [] }).emittedBy.length;
  const elsewhere = (name) => elsewhereOf(model, part, name);
  return {
    views, actors, assumed, elsewhere, part,
    mark: (name) => factMark(assumed(name), !!(model.events.get(name) || {}).declared, elsewhere(name)),
    declaredEv: (name) => assumed(name) && !!(model.events.get(name) || {}).declared, // used, declared, nothing records it
    declaredSub: (name) => { const ctx = model.events.get(name).declared.context; return ctx ? `declared · ${ctx}` : 'declared'; },
    viewLabel: (name) => { const v = views.get(name); return v ? `${name}(${v.params.join(', ')})` : name; },
  };
}

/* How a context is named on a box: by its name, or as outside any context. */
const placeName = (context) => (context && context !== OUTSIDE ? context : 'outside any context');

/**
 * The contexts that record an event when none of them is the one drawn (#072 FR-006): OUTSIDE for a recorder in no
 * context, each once in written order; empty on the whole board or for an event the drawn context records.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(r) where r = recorders of the event (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function elsewhereOf(model, part, name) {
  if (!part.context) return [];
  const by = (model.events.get(name) || { emittedBy: [] }).emittedBy.map((x) => x.context || OUTSIDE);
  return by.includes(part.context) ? [] : [...new Set(by)];
}

/* Where an event drawn from elsewhere is recorded, as its box says it: recorded in Catalog, Orders, or recorded outside any context. */
const recordedText = (contexts) => (contexts.length === 1 && contexts[0] === OUTSIDE ? 'recorded outside any context' : `recorded in ${contexts.map(placeName).join(', ')}`);

/* What a checked fact with no box adds to its name: (recorded in Catalog), (declared), (assumed), or nothing. */
const factMark = (assumed, declared, elsewhere) => {
  if (elsewhere.length) return ` (${recordedText(elsewhere)})`;
  if (!assumed) return '';
  return declared ? ' (declared)' : ' (assumed)';
};

/* A box for an element the drawn context references from another scope: dashed, saying where it is. */
const foreignLook = (kind, context) => ({ kind, elsewhere: true, sub: context ? `in ${context}` : 'outside any context' });

/* A command box's notes: where it translates from, the facts it checks, its append conditions and its responses (refusals live in their own field, #64). */
const commandNotes = (cmd, checks) => [
  ...(cmd.source && cmd.source.system ? [`translates from ${clip(`${cmd.source.system} ${cmd.source.version || ''}`.trim(), 30)}`] : []),
  ...(checks.length ? [`checks ${checks.join(', ')}`] : []),
  ...cmd.appendNotes,
  ...cmd.returnsNotes,
];

/* One line's written @append and @conflict: the facts it leaves out, and its note (append names; retry N or fail), once per distinct note. */
function appendOf(g, cmd, bEvents) {
  const cov = Model.appendCoverage(cmd, bEvents);
  if (cov) for (const f of cmd.on) if (!cov.covered.has(f)) g.outside.add(f);
  const note = appendNote(cmd);
  if (note && !g.appendNotes.includes(note)) g.appendNotes.push(note);
}

/* The command note, such as append #pair; retry 3: the written @append names and @conflict handling, or '' when neither is written. */
const appendNote = (cmd) => [cmd.append && `append ${cmd.append.join(', ')}`, cmd.conflict && (cmd.conflict.action === 'retry' ? `retry ${cmd.conflict.limit}` : 'fail')].filter(Boolean).join('; ');

/**
 * A command box's refusal lines, one per code in branch order, such as `rejects INVALID if bad · worse`: each code's distinct
 * full guards, `default` last, written by routeText; a code only the default route gives reads `rejects CODE` (#64).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(β·k) where β = branches, k = guards to one code, a handful (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 derived; threshold <= 10
 * - Caching: none
 */
function refusalsOf(cmd) {
  const codes = new Map();
  for (const b of cmd.branches) {
    if (!b.reject) continue;
    const r = codes.get(b.reject) || codes.set(b.reject, { guards: [], default: false }).get(b.reject);
    if (b.default) r.default = true;
    else if (!r.guards.includes(b.guard)) r.guards.push(b.guard);
  }
  return [...codes].map(([code, r]) => routeText(r, `rejects ${code} if `, 24, 60) || `rejects ${code}`);
}

/* The refusals field, present only on a box that refuses, so other boxes stay as they were. */
const refusalsField = (cmd) => { const r = refusalsOf(cmd); return r.length ? { refusals: r } : {}; };

/* A checked fact as the note shows it: wildcard, and whether it is assumed or only declared. */
const checkLabel = (h, f, outside) => `${f.name}${f.wildcard ? '*' : ''}${h.mark(f.name)}${outside ? ' (not in append)' : ''}`;

/**
 * The arrow label from a caller to its command: the first trigger and how many more, then the caller's parameter lists
 * when any differs from the box's, such as `Admin · (other)` or `(id) | (other)` (#62).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(l·k) where l = the caller's distinct parameter lists, k = parameters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
const triggerArrow = (caller, box) => {
  const t = caller.triggers.length ? `${triggerLabel(caller.triggers[0])}${caller.triggers.length > 1 ? ` +${caller.triggers.length - 1}` : ''}` : '';
  const own = [...caller.lists.keys()].some((k) => k !== box) ? [...caller.lists.values()].map((p) => `(${p.join(', ')})`).join(' | ') : '';
  return clip([t, own].filter(Boolean).join(' · '), 32);
};

/* The same slug as lib/diagram/links.js, which requires this file. */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/**
 * Actor box ids: the first caller is actor:<name>, each later one actor:<name>@<slug>, with the next free -2, -3 on its own slug when taken.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(a²) in the callers a of one command, only when slugs collide; O(a) otherwise (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function callerIds(cmd) {
  const taken = new Set();
  return [...cmd.callers.values()].map((c, i) => {
    let id = `actor:${cmd.name}`;
    if (i) {
      const base = `${id}@${slug(c.actor)}`;
      id = base;
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    }
    taken.add(id);
    return id;
  });
}

/**
 * Phase 1: each command owns a column, with its callers' actor boxes stacked above it (#62).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·(β + a·k)) where c = commands, β = branches, a = callers, k = parameters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function placeCommands(model, g, h, cmds) {
  cmds.forEach((cmd, col) => {
    const kind = model.actorKind(cmd.actor);
    const planned = !!cmd.annotations.planned;
    const slice = kind === 'external' ? 'translation' : 'state change';
    const box = Model.paramKey(cmd);
    cmd.actorIds = callerIds(cmd);
    const actors = [...cmd.callers.values()].map((caller, i) => {
      const declared = h.actors.get(caller.actor.toLowerCase());
      const ck = model.actorKind(caller.actor);
      return g.put(cmd.actorIds[i], 'actor', declared ? declared.name : caller.actor, col, { kind: ck === 'external' ? 'external' : 'actor', ranges: caller.lines.map((l) => [l, l]) });
    });
    const c = g.put(`cmd:${cmd.name}`, 'command', `${cmd.name}(${cmd.params.join(', ')})`, col, { kind: 'command', sub: planned ? 'planned' : slice, slice, planned, ranges: cmd.ranges, notes: commandNotes(cmd, []), ...refusalsField(cmd), fullNotes: cmd.notes, checks: [] }); // placeDecides sets checks once every event box is placed
    [...cmd.callers.values()].forEach((caller, i) => g.addEdge(actors[i].id, c.id, 'triggers', triggerArrow(caller, box)));
    g.bump(col);
  });
}

/**
 * The events each command emits hang beneath it; returns each command's boxes, for its slice.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·β·m) where β = branches, m = emits per branch (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function hangEvents(g, cmds) {
  const membersOf = new Map();
  const routes = routesByBox(cmds);
  for (const cmd of cmds) {
    const c = g.nodes.get(`cmd:${cmd.name}`);
    const members = [...cmd.actorIds, c.id];
    for (const br of cmd.branches) members.push(...hangBranch(g, c, br, routes.get(c.id)));
    membersOf.set(cmd, members);
  }
  return membersOf;
}

/**
 * Every route each command box records each event on, gathered over every actor and block that shares the box (#63).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·β·m), one pass over what hangEvents walks (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function routesByBox(cmds) {
  const out = new Map();
  for (const cmd of cmds) {
    const box = out.get(`cmd:${cmd.name}`) || out.set(`cmd:${cmd.name}`, new Map()).get(`cmd:${cmd.name}`);
    for (const br of cmd.branches) for (const em of br.emits) {
      const r = box.get(em.event) || box.set(em.event, { guards: [], default: false, always: false }).get(em.event);
      if (br.always) r.always = true;
      else if (br.default) r.default = true;
      else if (!r.guards.includes(br.guard)) r.guards.push(br.guard);
    }
  }
  return out;
}

/**
 * The text for a set of routes: `always` alone, blank for the default alone, else the guards, each clipped to `each`, joined
 * by " · " with `default` last; past `cap` the last guards give way to "…", never `default` (#63); the cap is a target: the
 * prefix, `default` and one guard always show, and "…" marks only a guard actually dropped (#64).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k²) where k = guards to one event, a handful (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 derived; threshold <= 10
 * - Caching: none
 */
function routeText(r, prefix, each, cap) {
  if (r.always) return 'always';
  if (!r.guards.length) return '';
  const parts = r.guards.map((x) => clip(x, each));
  const tail = r.default ? ['default'] : [];
  const text = (cut) => prefix + [...parts, ...cut, ...tail].join(' · ');
  const all = parts.length;
  if (text([]).length <= cap) return text([]);
  while (parts.length > 1 && text(['…']).length > cap) parts.pop();
  return parts.length < all ? text(['…']) : text([]);
}

/* One branch's events: placed under the command box that first records them, its condition naming all that box's routes, and an arrow from this box either way. */
function hangBranch(g, c, br, routes) {
  return br.emits.map((em) => {
    const id = `evt:${em.event}`;
    const r = routes.get(em.event);
    if (!g.nodes.has(id)) g.put(id, 'event', em.event, c.col, { kind: 'event', indent: 26, sub: routeText(r, 'if ', 30, 60), owner: c.id });
    const own = g.nodes.get(id).owner === c.id;
    g.addEdge(c.id, id, own ? 'tree' : 'emits', own ? '' : routeText(r, '', 24, 48));
    return id;
  });
}

/* Notes on a read model box: facts nothing records, where it is read, and the commands whose positions it awaits. */
function viewNotes(h, view, g) {
  const notes = [];
  const unemitted = [...new Set(view.sources.map((s) => s.name).filter((n) => h.assumed(n) && !g.nodes.has(`evt:${n}`)))].map((n) => (h.declaredEv(n) ? `${n} (declared)` : n));
  if (unemitted.length) notes.push(`from ${clip(unemitted.join(', '), 40)}`);
  if (view.triggers.length) notes.push(`read in ${clip(view.triggers.map(triggerLabel).join(', '), 36)}`);
  if (view.awaits) notes.push(`awaits ${clip(view.awaits.join(', '), 40)}`);
  return notes;
}

/* Where a read model no boxed event feeds goes: stacked just before its first reading command (a new column, shared by the
   others that reader reads, #205), else at the end of the timeline. Returns the column and the reader it sits before. */
function unfedColumn(g, ids, stacked) {
  if (!ids) return { col: g.free('command', g.end) };
  const first = ids.reduce((a, id) => (g.colOf.get(id) < g.colOf.get(a) ? id : a));
  if (stacked.has(first)) return { col: stacked.get(first).col, first };
  const col = g.colOf.get(first);
  g.insert(col);
  return { col, first };
}

/* An unfed read model that a policy's trigger event feeds gets that event's box just before it, so it reads with an arrow (#212). */
function triggerBefore(g, h, view, at, triggers) {
  const trigger = view.sources.find((s) => triggers.has(s.name));
  if (trigger) { g.insert(at.col); triggerEvent(g, h, trigger.name, at.col); at.col++; }
  return at;
}

/**
 * Phase 2: read models sit in the command row, right of the latest event that feeds them;
 * one no boxed event feeds sits just before the first command that reads it (#205).
 * An unfed read model that a policy's trigger event feeds gets that event's box just before it (#212).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(v·s + c·f + p) plus the column inserts of next() and insert() (derived by reading the code)
 * - Cyclomatic Complexity (CC): 11 measured (11 on main too); target <= 8, over budget
 * - Branch Coverage: 91.7% measured; target >= 90%
 * - CRAP Score: 11.1 measured; threshold <= 10, over budget
 * - Largest nested function: CC 3 measured (unfedColumn), covered by the #205 tests; triggerBefore CC 2 (#212)
 * - Caching: none
 */
function placeViews(model, g, h, part) {
  const readers = new Map(); // read model box -> the command boxes that read it with from [...]
  for (const cmd of part.commands) for (const f of cmd.from) { const k = Model.refBox(f); (readers.get(k) || readers.set(k, []).get(k)).push(`cmd:${Model.box(model, 'command', cmd)}`); }
  const stacked = new Map(); // first reader -> the unfed read model placed just before it
  const triggers = new Set(part.policies.map((p) => p.trigger.event).filter(Boolean));
  for (const view of part.views) {
    placeForeignSources(g, h, view);
    const srcCols = view.sources.map((s) => g.colOf.get(`evt:${s.name}`)).filter((c) => c !== undefined);
    const box = Model.box(model, 'view', view);
    const at = srcCols.length ? { col: g.next('command', Math.max(...srcCols)) } : triggerBefore(g, h, view, unfedColumn(g, readers.get(box), stacked), triggers);
    const col = at.col;
    const planned = !!view.annotations.planned;
    const v = g.put(`view:${box}`, 'command', h.viewLabel(box), col, { kind: 'view', sub: planned ? 'planned' : 'state view', slice: 'state view', planned, ranges: [[view.line, view.endLine]], fullNotes: view.notes, notes: [] });
    if (at.first && !stacked.has(at.first)) stacked.set(at.first, v);
    v.notes.push(...viewNotes(h, view, g));
    for (const s of view.sources) if (g.nodes.has(`evt:${s.name}`)) g.addEdge(`evt:${s.name}`, v.id, 'projects');
    g.bump(col);
    g.slices.push({ type: 'state view', name: view.name, nodes: [v.id, ...view.sources.map((s) => `evt:${s.name}`).filter((id) => g.nodes.has(id))] });
  }
}

/* The box of a read model, drawn as not declared when the model never declares it. */
const readModel = (g, h, name) => {
  if (!g.nodes.has(`view:${name}`)) { const col = g.free('command', g.end); g.put(`view:${name}`, 'command', h.viewLabel(name), col, missingView(h, name)); g.bump(col); }
  return g.nodes.get(`view:${name}`);
};

/* A read model with no box yet: one of another scope when the model defines it (only a board of one context lacks it), else not declared. */
const missingView = (h, name) => (h.views.has(name) ? foreignLook('view', h.views.get(name).context) : { kind: 'view', declared: false, sub: 'not declared' });

/**
 * Gives each source of a read model that only other contexts record its event box, before the read model is placed, so it is
 * read with an arrow as on the whole board (#072 FR-006); nothing on the whole board.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s·r) where s = sources, r = recorders per event (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 derived; threshold <= 10
 * - Caching: none
 */
function placeForeignSources(g, h, view) {
  for (const s of view.sources) if (h.elsewhere(s.name).length) triggerEvent(g, h, s.name, g.free('event', 0));
}

/* A read is the label of a from [...] fact: its freshness, and whether it may be empty. */
const readLabel = (f) => [f.freshness ? `fresh ${f.freshness}` : '', f.optional ? 'may be empty' : ''].filter(Boolean).join(', ');

/* A command reads a read model (when it sits to its right, placeRepeats draws a repeat of it left of the command). */
function placeReads(g, h, cmds) {
  for (const cmd of cmds) for (const f of cmd.from) if (Model.refBox(f)) g.addEdge(readModel(g, h, Model.refBox(f)).id, `cmd:${cmd.name}`, 'reads', readLabel(f)); // an ambiguous read draws nothing (#51)
}

/* An on [...] fact as its decides-from arrow shows it: *, the tags it queries, its window, its alias, and not in append when its line's written
   @append leaves it out. Freshness and @optional are not shown. */
const decideLabel = (f, outside = false) => {
  const w = /(?:^|,)\s*window:\s*([^,]+)/.exec(f.args || '');
  return [f.wildcard ? '*' : '', ...(f.tags || []).map((t) => `#${t.name}`), w ? `window ${w[1].trim()}` : '', f.alias ? `as ${f.alias}` : '', outside ? 'not in append' : ''].filter(Boolean).join(', ');
};

/**
 * Phase 4: a command decides from the events in its on [...]. Each event with a box gets one dotted
 * arrow, its facts' labels joined with "; "; facts with no box stay in the checks note.
 * Runs after the policies, because a policy can give an assumed or declared event its box.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·o) where c = commands, o = on facts (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
function placeDecides(g, h, cmds) {
  for (const cmd of cmds) {
    const c = g.nodes.get(`cmd:${cmd.name}`);
    const byEvent = new Map();
    for (const f of cmd.on) (byEvent.get(f.name) || byEvent.set(f.name, []).get(f.name)).push(decideLabel(f, cmd.outside.has(f)));
    for (const [name, labels] of byEvent) if (g.nodes.has(`evt:${name}`)) g.addEdge(`evt:${name}`, c.id, 'decides', [...new Set(labels.filter(Boolean))].join('; '));
    c.checks = [...new Set(cmd.on.filter((f) => !g.nodes.has(`evt:${f.name}`)).map((f) => checkLabel(h, f, cmd.outside.has(f))))];
    c.notes = commandNotes(cmd, c.checks);
  }
}

/* The event box a policy starts on, drawn as declared or assumed when no command records it. */
function triggerEvent(g, h, name, col = g.free('event', g.end)) {
  const eid = `evt:${name}`;
  if (g.nodes.has(eid)) return eid;
  g.put(eid, 'event', name, col, eventLook(h, name));
  g.bump(col);
  return eid;
}

/* How an event box nothing on this board records looks: recorded in another context, declared, or assumed. */
function eventLook(h, name) {
  const elsewhere = h.elsewhere(name);
  if (elsewhere.length) return { kind: 'event', elsewhere: true, sub: recordedText(elsewhere) };
  return h.declaredEv(name) ? { kind: 'event', declared: true, sub: h.declaredSub(name) } : { kind: 'event', assumed: true, sub: 'assumed' };
}

/* The implied to-do read model of a trigger event, right of it; shared by every policy that event triggers. */
function impliedReadModel(g, event, eid, ranges) {
  const id = `implied:${event}`;
  const gate = g.nodes.get(id) || g.put(id, 'command', event, g.next('command', g.colOf.get(eid)), { kind: 'view', implied: true, sub: 'implied read model', ranges: [] });
  gate.ranges.push(...ranges);
  g.bump(gate.col);
  return gate;
}

/**
 * The node that wakes a processor: its timer, or the read model its trigger event feeds (one it reads, else an implied one
 * under the rule sets that teach the to-do read model), else under core the trigger event itself.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(f·(s)) where f = from reads, s = sources per read model (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function gateOf(model, g, h, pol, reads, ranges, todo) {
  if (pol.trigger.schedule) {
    const id = `timer:${pol.trigger.schedule}`;
    const timer = g.nodes.get(id) || g.put(id, 'actor', pol.trigger.schedule, g.free('actor', g.end), { kind: 'timer' });
    g.bump(timer.col);
    return timer;
  }
  if (!pol.trigger.event) return undefined;
  const eid = triggerEvent(g, h, pol.trigger.event);
  const fed = reads.find((r) => !needsImpliedReadModel(model, { ...pol, from: [r.f] }));
  if (!fed && !todo) return g.nodes.get(eid); // core: the model states no read model, so the event starts the processor itself
  const gate = fed ? fed.node : impliedReadModel(g, pol.trigger.event, eid, ranges);
  g.addEdge(eid, gate.id, 'projects');
  return gate;
}

const ruleBoxId = Model.ruleBoxId;

/* What a processor box says under its name. */
function processorSub(pol, rule) {
  if (pol.annotations.planned) return 'planned';
  if (pol.name) return [...new Set(pol.rules.map((r) => r.worker || 'automation'))].join(', ');
  return rule.worker ? 'automation' : 'unnamed processor';
}

/* Who a rule's slice and box are named after. */
const processorName = (pol, rule) => rule.worker || 'automation';

/**
 * The processor box of one rule, right of what it reads and of earlier processors on the same trigger.
 * `after` is read now, because earlier inserts may have shifted those columns.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(f + q) where q = processors already placed on this trigger, plus the insert of next() (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
function placeProcessor(model, g, r) {
  const { pol, rule, i, gate, reads, placed, ranges } = r;
  const wid = ruleBoxId(model, pol, rule, i);
  const after = Math.max(-1, ...[gate, ...reads.map((x) => x.node), ...placed.map((id) => g.nodes.get(id))].filter(Boolean).map((n) => n.col)); // live: inserts shift columns
  if (!g.nodes.has(wid)) placed.push(wid);
  const sub = processorSub(pol, rule);
  const w = g.nodes.get(wid) || g.put(wid, 'actor', pol.name ? wid.slice(7) : processorName(pol, rule), g.next('actor', after), { kind: 'policy', sub, slice: 'automation', planned: !!pol.annotations.planned, fullNotes: pol.notes, notes: [] });
  if (!pol.name || i === 0) (w.ranges = w.ranges || []).push(...ranges); // a named policy's box stands for its lines once
  g.bump(w.col);
  return w;
}

/* The arrows into a processor: from each read model it reads, and from its gate when it does not read that. */
function wireInputs(g, w, reads, gate, guard) {
  for (const x of reads) g.addEdge(x.node.id, w.id, 'reads', [x.label, x.node === gate ? guard : ''].filter(Boolean).join(', '));
  if (gate && !reads.some((x) => x.node === gate)) g.addEdge(gate.id, w.id, gate.kind === 'view' ? 'reads' : 'triggers', guard);
}

/* The command a rule invokes, right of the processor; drawn as not modeled when nothing declares it. A named policy labels it with the rule's guard, else with its arguments. */
function placeRuleCommand(g, r, w, at, ruleGuard) {
  const { pol, rule, placed, members } = r;
  if (!rule.command) return;
  const label = pol.name ? ruleGuard : clip(rule.command.args, 24);
  const cid = `cmd:${Model.refBox(rule.command) || rule.command.name}`;
  if (!g.nodes.has(cid)) { const col = g.next('command', at); g.put(cid, 'command', `${rule.command.name}()`, col, missingCommand(rule.command)); g.bump(col); placed.push(cid); }
  g.addEdge(w.id, cid, 'invokes', label);
  members.push(cid);
}

/* A command a rule runs with no box yet: one of another scope when a statement writes it (only a board of one context lacks it), else not modeled. */
const missingCommand = (ref) => (ref.target && ref.target.els.length ? foreignLook('command', ref.target.context) : { kind: 'command', declared: false, sub: 'not modeled' });

/* The events a rule records itself, right of the processor. */
function placeRuleEvents(g, r, w, at, label) {
  const { rule, placed, members } = r;
  for (const em of rule.emits) {
    const id = `evt:${em.event}`;
    if (!g.nodes.has(id)) { const col = g.next('event', at); g.put(id, 'event', em.event, col, { kind: 'event' }); g.bump(col); placed.push(id); }
    g.addEdge(w.id, id, 'emits', label);
    members.push(id);
  }
}

/* A rule's slice starts at its trigger event and gate. */
const ruleMembers = (pol, gate, w) => [...(pol.trigger.event ? [`evt:${pol.trigger.event}`] : []), ...(gate ? [gate.id] : []), w.id];

/* An automation slice is named after its policy, else its worker, else its trigger. */
const sliceName = (pol, rule) => pol.name || rule.worker || Model.policyLabel(pol);

/**
 * One policy rule: its processor, the arrows in, and the command or events it produces, as an automation slice.
 * A named policy's results sit right of all its earlier results, each labelled by its own guard.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(f + q + m) where q = processors and results placed on this trigger, m = emits, plus the inserts of next() (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function placeRule(model, g, r) {
  const { pol, rule, gate, reads, placed } = r;
  const w = placeProcessor(model, g, r);
  const ruleGuard = clip(rule.guard || '', 24);
  const at = pol.name ? Math.max(w.col, ...placed.map((id) => g.nodes.get(id).col)) : w.col;
  wireInputs(g, w, reads, gate, pol.name ? '' : ruleGuard);
  r.members = ruleMembers(pol, gate, w);
  placeRuleCommand(g, r, w, at, ruleGuard);
  placeRuleEvents(g, r, w, at, pol.name ? ruleGuard : '');
  g.slices.push({ type: 'automation', name: sliceName(pol, rule), nodes: [...new Set(r.members)] });
}

/**
 * Phase 3: policies. The processor sits right of what it reads, results right of the processor;
 * a later processor on the same trigger sits right of earlier ones, so siblings keep source order.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(p·r·(f + q + m)) plus the inserts of next() (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
function placePolicies(model, g, h, todo, part) {
  const siblings = new Map();
  for (const pol of part.policies) {
    const ranges = [[pol.line, pol.endLine]];
    const reads = pol.from.filter(Model.refBox).map((f) => ({ f, node: readModel(g, h, Model.refBox(f)), label: f.freshness ? `fresh ${f.freshness}` : '' }));
    const gate = gateOf(model, g, h, pol, reads, ranges, todo);
    const sibKey = gate ? gate.id : reads.map((x) => x.node.id).join(',');
    if (!siblings.has(sibKey)) siblings.set(sibKey, []);
    const placed = siblings.get(sibKey); // earlier processors on this trigger and their results
    pol.rules.forEach((rule, i) => placeRule(model, g, { pol, rule, i, gate, reads, placed, ranges }));
  }
}

/**
 * Declared workers no policy runs: the model states them, so each gets a processor box after everything else, in written order, with no edges.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(N + p·r + w) where N = boxes placed, p·r = policy rules, w = workers (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function placeUnusedWorkers(model, g, part) {
  const run = Model.runWorkers(model);
  let col = Math.max(g.end, ...[...g.nodes.values()].map((n) => n.col + 1));
  for (const w of part.workers) {
    if (run.has(w.name)) continue;
    g.put(`pol:${w.name}`, 'actor', w.name, col, { kind: 'policy', sub: 'worker', slice: 'automation', planned: false, fullNotes: w.notes, notes: [], ranges: [[w.line, w.line]] });
    g.bump(col++);
  }
}

/* A repeat's sub-label: "repeat", plus the original's when that is what draws the box dashed (assumed, planned, not modeled...). */
const repeatSub = (o) => (o.sub && Object.keys(dashFlags(o)).length ? `repeat · ${o.sub}` : 'repeat');

/* The flags that draw a box dashed, copied onto its repeats. */
const dashFlags = (o) => Object.fromEntries(['assumed', 'declared', 'implied', 'planned', 'elsewhere'].filter((k) => o[k] || (k === 'declared' && o[k] === false)).map((k) => [k, o[k]])); // declared: false is "not declared"

/* Which end of a backward arrow is the shared one to repeat: what a processor or command produces, and a shared processor, are targets. */
const repeatsTarget = (e, to) => e.kind === 'invokes' || e.kind === 'emits' || to.kind === 'policy';

/* Where a backward arrow's repeat goes: under the emitting command (hang), right of the source (out), or left of the target (in). */
const sideOf = (g, e) => {
  if (e.kind === 'emits' && g.nodes.get(e.from).kind === 'command') return 'hang';
  return repeatsTarget(e, g.nodes.get(e.to)) ? 'out' : 'in';
};

/* The arrows that run from a later column to an earlier one, grouped by the box their repeats sit beside. */
function backwardGroups(g) {
  const col = (id) => g.nodes.get(id).col;
  const groups = new Map();
  for (const e of g.edges.filter((x) => col(x.from) > col(x.to))) {
    const side = sideOf(g, e);
    const key = `${side}>${side === 'in' ? e.to : e.from}`;
    (groups.get(key) || groups.set(key, []).get(key)).push({ e, side });
  }
  return [...groups.values()];
}

/* A repeat box: its original's kind, label and dashed look, marked as a repeat, with no notes or lines of its own. */
const repeatFields = (o, hang) => ({ kind: o.kind, repeatOf: o.id, sub: repeatSub(o), ...dashFlags(o), ...(hang ? { indent: 26 } : {}) });

/* One group's repeats: a new column beside its box (none when hung under a command), one repeat per original, the arrows rewired to them. */
function placeGroup(g, list, repeatId) {
  const { e: first, side } = list[0];
  const anchor = g.nodes.get(side === 'in' ? first.to : first.from);
  const at = side === 'out' ? anchor.col + 1 : anchor.col; // read live: earlier inserts shift columns
  if (side !== 'hang') g.insert(at);
  const end = side === 'in' ? 'from' : 'to';
  const made = new Map();
  for (const { e } of list) {
    const o = g.nodes.get(e[end]);
    if (!made.has(o.id)) made.set(o.id, g.put(repeatId(o.id), o.lane, o.label, at, repeatFields(o, side === 'hang')));
    e[end] = made.get(o.id).id;
  }
  g.bump(at);
}

/**
 * Last phase: no arrow runs back in time. Each arrow from a later column to an earlier one is rewired, one for one,
 * to a repeat of its shared end: the source in a new column just left of the target, or the target in a new column
 * just right of the source. A command's emit into an event another command owns hangs the repeat under the command.
 * One repeat per original per box it sits beside; one new column per such box.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(E + R·(N + K log K)) where E = arrows, R = boxes that get repeats beside them, each insert shifting N boxes and K taken cells (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Largest nested function: CC 7 measured (branch cov 100%, CRAP 7.0), `placeGroup`
 * - Caching: none
 */
function placeRepeats(g) {
  let n = 0;
  for (const list of backwardGroups(g)) placeGroup(g, list, (id) => `rep:${n++}:${id}`);
}

/* The element a box stands for: a repeat's original, else the box itself. */
const originalId = (id) => (id.startsWith('rep:') ? id.replace(/^rep:\d+:/, '') : id);

/* Boundaries as groups: each command in one, with the events it owns; showBindings then labels them (#67). */
function boundaryGroups(g, cmds, membersOf) {
  const byBoundary = new Map();
  for (const cmd of cmds) {
    if (!cmd.boundary) continue;
    const name = Model.refBox(cmd.boundary);
    if (!name) continue; // an ambiguous boundary draws no bracket (#51)
    if (!byBoundary.has(name)) byBoundary.set(name, { id: `bnd:${name}`, label: bindingKey(cmd.boundary), kind: 'boundary', members: new Set(), cmds: [] });
    const grp = byBoundary.get(name);
    grp.members.add(`cmd:${cmd.name}`);
    grp.cmds.push(cmd);
    for (const id of membersOf.get(cmd)) if (g.nodes.get(id).owner === `cmd:${cmd.name}`) grp.members.add(id);
  }
  showBindings(g, byBoundary.values());
  return [...byBoundary.values()].map(({ cmds: _cmds, ...grp }) => ({ ...grp, members: [...grp.members] }));
}

/**
 * A group whose cards bind its boundary with more than one distinct key text is labelled by the boundary name alone,
 * and its cards, and any card with several bindings of its own, show their bindings on their sub-label (#67).
 * Runs after placeRepeats, so a repeat's sub-label never carries a binding.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·b) where c = commands in a boundary, b = bindings per command; O(c) when every card has one matching binding (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function showBindings(g, groups) {
  for (const grp of groups) {
    const first = grp.cmds[0].boundary.args;
    if (grp.cmds.every((c) => c.bindings.length === 1 && c.boundary.args === first)) continue; // one binding: nothing to show
    const name = grp.id.slice(4);
    const keys = new Set(grp.cmds.flatMap((c) => c.bindings.filter((b) => b.name === name).map((b) => b.args)));
    if (keys.size > 1) grp.label = name;
    for (const cmd of grp.cmds) if (keys.size > 1 || cmd.bindings.length > 1) g.nodes.get(`cmd:${cmd.name}`).sub += ` · in ${bindingText(cmd.bindings)}`;
  }
}

/* A command's boundary binding as written: the boundary name and its keys as the parser squashed them (#67). */
const bindingKey = (b) => `${Model.refBox(b) || b.name}(${b.args})`;

/* Keeps each distinct binding of a command name's declarations, in source order; no two expressions are inferred equal. */
const addBinding = (g, cmd) => { if (cmd.boundary && !g.bindings.some((b) => b.name === cmd.boundary.name && b.args === cmd.boundary.args)) g.bindings.push(cmd.boundary); };

/**
 * A card's bindings, joined by " | " and capped at 60 characters by whole bindings with " | …" counted; the first stays whole.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(b) where b = bindings of one command (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function bindingText(bindings) {
  const keys = bindings.map(bindingKey);
  const all = keys.join(' | ');
  if (all.length <= 60 || keys.length === 1) return all;
  let out = keys[0];
  for (const k of keys.slice(1)) {
    if (`${out} | ${k} | …`.length > 60) break;
    out = `${out} | ${k}`;
  }
  return `${out} | …`;
}

/**
 * Lays out the Event Modeling board (uncached; buildBoard is the entry point).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(N + E + c·b + p·r·q) plus the column inserts of next(), which may shift every box (O(N) each; the layout may be superlinear in the boxes of one diagram) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
function layoutBoard(model, todo, part = model) {
  const g = grid();
  const h = lookups(model, part);
  const cmds = orderCommands(model, part, commandGroups(model, part));
  placeCommands(model, g, h, cmds);
  const membersOf = hangEvents(g, cmds);
  placeViews(model, g, h, part);
  placeReads(g, h, cmds);
  placePolicies(model, g, h, todo, part);
  placeDecides(g, h, cmds);
  placeRepeats(g);
  placeUnusedWorkers(model, g, part);
  for (const cmd of cmds) g.slices.push({ type: model.actorKind(cmd.actor) === 'external' ? 'translation' : 'state change', name: cmd.name, nodes: [...new Set(membersOf.get(cmd))] });
  const list = [...g.nodes.values()];
  const cols = Math.max(...list.map((n) => n.col)) + 1;
  return { title: model.system ? model.system.name : 'eventline model', ...(part.context ? { context: part.context } : {}), lanes: LANES, nodes: list, edges: g.edges, slices: g.slices, groups: boundaryGroups(g, cmds, membersOf), cols };
}

/* A refusing branch records nothing (its emits are empty); only an always edge needs Model.recordedEvents to tell whether it can run. */
function addRecorded(live, cmd) {
  if (cmd.always) for (const e of Model.recordedEvents(cmd)) live.add(e);
  else for (const br of cmd.branches) for (const em of br.emits) live.add(em.event);
}

/**
 * The live events of a model: those a command can record (Model.recordedEvents, so never a dead always edge), a policy rule records, or that start a policy (#212).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·β·m + p·r·m) where β = branches, m = events per branch or rule, r = rules per policy (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured, plus addRecorded CC 5; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none; pruneBoard calls it once per pruned board, which buildBoard caches
 */
function liveEvents(model) {
  const live = new Set();
  for (const cmd of model.commands) addRecorded(live, cmd);
  for (const pol of model.policies) {
    if (pol.trigger.event) live.add(pol.trigger.event);
    for (const rule of pol.rules) for (const em of rule.emits) live.add(em.event);
  }
  return live;
}

/**
 * Loose ends: read models nothing reads, no trigger reaches and no live event feeds; declared workers no policy runs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·f + v·(t + s) + p·f + w + p·r) plus liveEvents, where f = from reads, t = triggers per read model, s = sources per read model, w = workers, p·r = policy rules (derived by reading the code)
 * - Cyclomatic Complexity (CC): 11 measured (10 on main); target <= 8, over budget
 * - Branch Coverage: 90.9% measured; target >= 90%
 * - CRAP Score: 11.1 measured; threshold <= 10, over budget
 * - Caching: none
 */
function unusedIds(model) {
  const used = new Set();
  const live = liveEvents(model);
  for (const x of [...model.commands, ...model.policies]) for (const f of x.from) used.add(`view:${Model.refBox(f)}`);
  for (const v of model.views) if ((v.triggers || []).length || v.sources.some((s) => live.has(s.name))) used.add(`view:${Model.box(model, 'view', v)}`);
  const out = new Set();
  for (const v of model.views) {
    const id = `view:${Model.box(model, 'view', v)}`;
    if (!used.has(id)) out.add(id);
  }
  const run = Model.runWorkers(model);
  for (const w of model.workers) if (!run.has(w.name)) out.add(`pol:${w.name}`);
  return out;
}

function pruneBoard(board, model) {
  const drop = unusedIds(model);
  if (drop.size === 0) return board;
  const nodes = board.nodes.filter((n) => !drop.has(n.id));
  const edges = board.edges.filter((e) => !drop.has(e.from) && !drop.has(e.to));
  const groups = board.groups.map((g) => ({ ...g, members: g.members.filter((id) => !drop.has(id)) })).filter((g) => g.members.length > 0);
  const slices = board.slices.map((s) => ({ ...s, nodes: s.nodes.filter((id) => !drop.has(id)) })).filter((s) => s.nodes.length > 0);
  const cols = nodes.length ? Math.max(...nodes.map((n) => n.col)) + 1 : 0;
  return { ...board, nodes, edges, groups, slices, cols };
}

/**
 * What one board draws (#072): the whole model, or with opts.context the statements of that context, which it checks first;
 * key tells the cached boards apart. Lookups keep reading the whole model, so ids and recorders stay the whole model's.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c + v + p + w) with a context, O(k) for the check; O(1) without (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 derived; threshold <= 10
 * - Caching: none; buildBoard caches the board it draws
 */
function selectionOf(model, opts) {
  checkContext(model, opts);
  const context = opts.context;
  if (!context) return { part: model, key: '' };
  const here = (x) => x.context === context;
  return { part: { context, commands: model.commands.filter(here), views: model.views.filter(here), policies: model.policies.filter(here), workers: model.workers.filter(here) }, key: context };
}

/* One board per parsed model, rule set and showUnused. A model is not changed after parse, and nothing changes a board, so check and render can share it. */
const boards = new WeakMap();

/**
 * The Event Modeling board of a model, built once per model object.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1) after the first call for a model, resolved profile list and showUnused (the list resolves once, cached); the first call for a list costs layoutBoard (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: WeakMap keyed by the model, then a Map keyed by the resolved profile names and showUnused, so boards are dropped with their model
 */
function buildBoard(model, opts = {}) {
  const names = listOf(opts);
  // The registry only with extensions, required here so the browser never loads it (#160); their profiles may include eventline:eventmodeling.
  const profiles = opts.extensions && opts.extensions.length ? resolve(names, require('../rules/extensions').registryFor(opts.extensions)) : resolve(names);
  const showUnused = opts.showUnused !== false;
  const { part, key: only } = selectionOf(model, opts);
  if (!boards.has(model)) boards.set(model, new Map());
  const cache = boards.get(model);
  const set = profiles.names.join(' ');
  const key = `${set}|${showUnused}|${only}`;
  if (!cache.has(key)) {
    const fullKey = `${set}|true|${only}`;
    if (!cache.has(fullKey)) cache.set(fullKey, layoutBoard(model, todo(profiles), part)); // a list that includes eventline:eventmodeling teaches the to-do read model
    if (!showUnused) cache.set(key, pruneBoard(cache.get(fullKey), model));
  }
  return cache.get(key);
}

/**
 * A box's lines under it, in the SVG order: translates from and checks notes, then its refusal lines (#64), then the other notes (#145).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k) where k = notes on one box, a handful (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 derived; threshold <= 10
 * - Caching: none
 */
function noteOrder(n) {
  const notes = n.notes || [];
  const head = notes.filter((x) => /^(translates from|checks) /.test(x)).length;
  return [...notes.slice(0, head), ...(n.refusals || []), ...notes.slice(head)];
}

/* The generic graph form, for the Mermaid and DOT exporters. */
/**
 * The board as a generic graph for the Mermaid and DOT exporters.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(N + E + G) where N = boxes, E = arrows, G = groups (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Largest nested function: CC 4 measured (branch cov 100%, CRAP 4.0), `edges: board.edges.map((e) => ({ from: originalId(e.from), to: or`; the node map is CC 3 with its lines (#145)
 * - Caching: none
 */
const withNotes = (lines) => (lines.length ? { notes: lines } : {});
function boardToGraph(board) {
  return {
    title: `${board.title} event model${board.context ? ` · ${board.context}` : ''}`,
    direction: 'LR',
    nodes: board.nodes.filter((n) => !n.repeatOf).map((n) => ({ id: n.id, label: n.label, kind: n.kind, sub: n.sub || '', ...withNotes(noteOrder(n)) })), // Mermaid and DOT lay out without a time axis: one node per element
    edges: board.edges.map((e) => ({ from: originalId(e.from), to: originalId(e.to), label: e.label || '', style: e.kind === 'reads' ? 'dashed' : e.kind === 'decides' ? 'dotted' : 'solid' })),
    groups: board.groups.map((g) => ({ id: g.id, label: g.label, members: g.members })),
  };
}

module.exports = { buildBoard, boardToGraph, noteOrder, routeText, decideLabel, originalId, needsImpliedReadModel, LANES, LANE_LABELS };
