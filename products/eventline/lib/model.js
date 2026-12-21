'use strict';

const scopes = require('./scopes');

/*
 * The parsed model plus the indexes every command and diagram needs.
 * The parser fills the arrays; finalize() derives the rest, so no command
 * has to re-walk the statements to answer "who emits this event?".
 */
class Model {
  constructor() {
    this.system = null;
    this.contexts = [];
    this.actors = [];
    this.services = [];
    this.workers = [];
    this.extensionBlocks = []; // extension ns { ... } in written order (#158)
    this.boundaries = [];
    this.views = [];
    this.commands = [];
    this.policies = [];
    this.flows = []; // flow Name { steps } (#34), in written order
    this.declarations = []; // event name { fields }, folded into events by finalize()
    this.events = new Map();
  }

  /**
   * Derives the event index from the parsed statements.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(c·o + c·m + v·s + p·r·m + d) where o = on facts, m = emits per branch, s = sources per read model, r = rules per policy, d = declarations; linear in model size (derived by reading the code)
   * - Cyclomatic Complexity (CC): 19 measured; target <= 8, over budget
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 19.0 measured; threshold <= 10, over budget
   * - Caching: builds this.events, the index check and render read instead of rescanning
   */
  finalize() {
    scopes.resolve(this); // which element each name means (#51), before anything reads a reference
    this.events = new Map();
    const ev = (name) => {
      if (!this.events.has(name)) this.events.set(name, { name, emittedBy: [], consumedBy: [], fields: [], declared: null });
      return this.events.get(name);
    };
    const emitted = (em, by) => {
      const e = ev(em.event);
      e.emittedBy.push(by);
      if (em.fields.length > e.fields.length) e.fields = em.fields;
    };

    for (const cmd of this.commands) {
      for (const fact of cmd.on) ev(fact.name).consumedBy.push({ kind: 'command', name: cmd.name, context: cmd.context });
      for (const br of Model.recordings(cmd)) {
        for (const em of br.emits) emitted(em, { kind: 'command', name: cmd.name, branch: br.default ? 'default' : br.guard, context: cmd.context });
      }
    }
    for (const view of this.views) {
      for (const src of view.sources) ev(src.name).consumedBy.push({ kind: 'view', name: view.name, context: view.context });
    }
    for (const pol of this.policies) {
      const who = Model.policyLabel(pol);
      if (pol.trigger.event) {
        const t = ev(pol.trigger.event);
        t.consumedBy.push({ kind: 'policy', name: pol.trigger.event, context: pol.context });
        if (pol.trigger.fields.length > t.fields.length) t.fields = pol.trigger.fields;
      }
      for (const rule of pol.rules) {
        for (const em of rule.emits) emitted(em, { kind: 'policy', name: who, worker: rule.worker, context: pol.context });
      }
    }
    // A declaration with a field list is the event's known payload.
    for (const d of this.declarations) {
      const e = ev(d.name);
      e.declared = { fields: d.fields && d.fields.map((f) => f.name), line: d.line, context: d.context };
      if (d.tags) e.declared.tags = d.tags;
      if (d.id) e.declared.id = d.id;
      if (d.namespaced) e.declared.namespaced = d.namespaced;
      if (d.fields) e.fields = d.fields;
    }
    if (this.flows.length) require('./flows').resolveSteps(this); // lazy: flows.js requires this module (#34)
  }

  /* 'actor' (declared), 'service' (declared internal service), 'external'
     (a system.external, or a name such as stripe-webhook that starts with one),
     or 'unknown'. Case-insensitive, because commands write `user` for `actor User`. */
  /**
   * Classifies a name as declared actor, service, external or unknown.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(a + s + x) where a = actors, s = services, x = system externals; callers run it per command, so O(c·(a + s + x)) per pass (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  actorKind(name) {
    const n = name.toLowerCase();
    if (this.actors.some((a) => a.name.toLowerCase() === n)) return 'actor';
    if ((this.services || []).some((a) => a.name.toLowerCase() === n)) return 'service';
    const ext = (this.system ? this.system.externals : []).map((e) => e.name.toLowerCase());
    if (ext.some((e) => n === e || n.startsWith(e + '-'))) return 'external';
    return 'unknown';
  }

  /* Events nobody emits and nobody declares: facts the model assumes (a session exists, a row exists). */
  /**
   * Lists events nobody emits or declares.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(e) where e = distinct events (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Largest nested function: CC 2 measured (branch cov 100%, CRAP 2.0), `return [...this.events.values()].filter((e) => e.emittedBy.l`
   * - Caching: none
   */
  assumedEvents() {
    return [...this.events.values()].filter((e) => e.emittedBy.length === 0 && !e.declared).map((e) => e.name);
  }

  /**
   * Plain object form of the model for JSON output.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(e) where e = distinct events (the statement arrays are passed by reference) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 2 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 2.0 measured; threshold <= 15
   * - Caching: none
   */
  toJSON() {
    return {
      system: this.system,
      contexts: this.contexts,
      actors: this.actors,
      services: this.services,
      ...(this.workers.length ? { workers: this.workers } : {}),
      ...(this.extensionBlocks.length ? { extensionBlocks: this.extensionBlocks } : {}),
      boundaries: this.boundaries,
      views: this.views,
      commands: this.commands,
      policies: this.policies,
      ...(this.flows.length ? { flows: this.flows } : {}),
      events: [...this.events.values()],
    };
  }
}

/* An event's tags as one line, name: expr joined by ", "; blank when it has none. */
Model.tagText = (e) => (e.declared && e.declared.tags ? e.declared.tags.map((t) => `${t.name}: ${t.expr}`).join(', ') : '');

/* The worker names any policy rule runs, named policy or not: what makes a declared worker used. */
Model.runWorkers = (model) => new Set(model.policies.flatMap((p) => p.rules.map((r) => r.worker).filter(Boolean)));

/* How a policy's trigger reads: its event, its timer, or from [ReadModel, ...]. */
/* What a command records: its branches, then its always edge shaped like a branch (guard "always"). */
Model.recordings = (cmd) => (cmd.always ? cmd.branches.concat({ guard: 'always', default: false, always: true, emits: cmd.always.emits, reject: null, line: cmd.always.line }) : cmd.branches);

/* An element's box name (#51): its name, or Context.Name when another scope defines the same kind and name. kind: view, command, boundary or policy. */
Model.box = (model, kind, x) => scopes.boxOf(model.scopes, kind, x);

/* The box a reference leads to: its element's, the name as written when it names nothing, null when it is ambiguous. */
Model.refBox = (ref) => (ref.target ? ref.target.box : ref.matches && ref.matches.length ? null : ref.name);

/* The key of a command's boundary: its element (lib/scopes.js), or the name as written when it is not declared. */
/* The name a listing prints (#51): the box name, or the name as written in JSON, which keeps names as written. */
Model.listed = (model, opts, kind, x) => (opts.format === 'json' ? x.name : Model.box(model, kind, x));
Model.listedRef = (opts, ref) => (opts.format === 'json' ? ref.name : Model.refBox(ref) || ref.name);

Model.boundaryKey = (b) => b.target || b.name;

/* Each boundary's events, keyed by Model.boundaryKey: the event types recorded by any command that states it. */
Model.boundaryEvents = (model) => {
  const out = new Map();
  for (const cmd of model.commands) {
    if (!cmd.boundary) continue;
    const k = Model.boundaryKey(cmd.boundary);
    const set = out.get(k) || out.set(k, new Set()).get(k);
    for (const br of Model.recordings(cmd)) for (const em of br.emits) set.add(em.event);
  }
  return out;
};

/**
 * What a written @append covers among the command's own on facts: null with no @append.
 * A #tag selects every fact querying it; a bare name is the boundary, else an alias, else an event.
 * unknown: names that select nothing; shared: aliases held by several facts.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(n·o) where n = names, o = on facts (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none; boundaryEvents is built once by the caller
 */
Model.appendCoverage = (cmd, boundaryEvents) => {
  if (!cmd.append) return null;
  const out = { covered: new Set(), unknown: [], shared: [] };
  for (const name of cmd.append) {
    const sel = appendSelect(cmd, name, boundaryEvents);
    if (sel === 'shared') out.shared.push(name);
    else if (sel === 'none') out.unknown.push(name);
    else for (const f of sel) out.covered.add(f);
  }
  return out;
};

/* The on facts one @append name selects; 'shared' for an alias several facts hold, 'none' when it names nothing the command reads. */
function appendSelect(cmd, name, boundaryEvents) {
  if (name.startsWith('#')) return orNone(cmd.on.filter((f) => (f.tags || []).some((t) => t.name === name.slice(1))));
  if (cmd.boundary && namesBoundary(cmd.boundary, name)) return cmd.on.filter((f) => (boundaryEvents.get(Model.boundaryKey(cmd.boundary)) || new Set()).has(f.name));
  const aliased = cmd.on.filter((f) => f.alias === name);
  if (aliased.length > 1) return 'shared';
  return orNone(aliased.length ? aliased : cmd.on.filter((f) => f.name === name));
}

/* @append names the command's boundary bare, as written in its in clause, or as Context.Name (#51). */
const namesBoundary = (b, name) => name === b.name || (!!b.target && (name === b.target.name || name === `${b.target.context}.${b.target.name}`));

const orNone = (facts) => (facts.length ? facts : 'none');

/* { position: true } when the command states @position and the branch records an event, else null: a branch that records nothing has no position. */
const positionPart = (cmd, branch, always) => (cmd.position && (branch.emits.length > 0 || always.length > 0) ? { position: true } : null);

/**
 * What one branch of a command returns to its caller: { reject } for a refusing branch, else { alternative, emission } for the
 * first @returns alternative the branch records (its own list first, then always), else null. A refusal records nothing.
 * With @position, a branch that records an event adds position: true, and answers { position: true } when it returns no alternative.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(a·m) where a = alternatives, m = emits of the branch and the always edge (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
Model.responseOf = (cmd, branch) => {
  if (branch.reject) return { reject: branch.reject };
  const always = cmd.always ? cmd.always.emits : [];
  const pos = positionPart(cmd, branch, always);
  for (const alternative of cmd.returns || []) {
    const emission = branch.emits.find((e) => e.event === alternative.event) || always.find((e) => e.event === alternative.event);
    if (emission) return { alternative, emission, ...pos };
  }
  return pos;
};

/* A response as the board note and the listings show it: a shape by its name, an event by its name, joined with " | "; '' with none. */
Model.returnsText = (cmd) => (cmd.returns ? cmd.returns.map((a) => a.shape || a.event).join(' | ') : '');

/* The response text with its position: "alternatives + position", the alternatives, "position", or ''. The board passes clipped alternatives. */
Model.responseText = (cmd, alternatives = Model.returnsText(cmd)) => {
  if (!cmd.position) return alternatives;
  return alternatives ? `${alternatives} + position` : 'position';
};

/* The returns column of the listings appears when some command states @returns or @position. */
Model.showsReturns = (model) => model.commands.some((c) => c.returns || c.position);

/* Whether a block's always events can be recorded: beside a branch that does not refuse, or when no guarded branch matches because the block has no default (always works like finally, #185). */
const alwaysRuns = (cmd) => !!cmd.always && (cmd.branches.some((b) => !b.reject) || !cmd.branches.some((b) => b.default));

/**
 * The events one command line can record: its non-refusing branches' events, plus its always events when alwaysRuns.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(β·m) where β = branches, m = emits (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
Model.recordedEvents = (cmd) => new Set([...cmd.branches.filter((b) => !b.reject), ...(alwaysRuns(cmd) ? [cmd.always] : [])].flatMap((b) => b.emits.map((e) => e.event)));

/* What the caller gets when no guarded branch matches: the response built from the always recording; null with a default or no always edge. */
Model.noMatchResponse = (cmd) => (cmd.always && !cmd.branches.some((b) => b.default) ? Model.responseOf(cmd, { emits: [], reject: null }) : null);

/* A line returns a position when it states @position and can record at least one event. */
Model.returnsPosition = (cmd) => !!cmd.position && Model.recordedEvents(cmd).size > 0;

/* The board box of a policy rule: one box for every rule of a named policy; an unnamed rule gets its worker's box, or its own. */
Model.ruleBoxId = (model, pol, rule, i) => (pol.name ? `policy:${Model.box(model, 'policy', pol)}` : rule.worker ? `pol:${rule.worker}` : `auto:${pol.line}:${i}`);

Model.policyLabel = (p) => p.trigger.event || p.trigger.schedule || `from [${p.from.map((f) => f.name).join(', ')}]`;

/* How messages and listings name a policy: policy <Name>, or its trigger when it has no name. */
Model.policyName = (p) => (p.name ? `policy ${p.name}` : Model.policyLabel(p));

/* Something records the event, checks it with on [...], folds it in a read model, or starts an automation from it. Scenarios and annotations don't count. */
Model.isUsed = (model, name) => {
  const e = model.events.get(name);
  return !!e && (e.emittedBy.length > 0 || e.consumedBy.length > 0);
};

/**
 * How many regions a boundary, or a command with no boundary, runs in: @cost(regions=n), at most all of them.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
Model.regionCount = (x, all) => {
  const n = parseInt(x.annotations.cost && x.annotations.cost.regions, 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, all) : all;
};

/**
 * A command's parameter list as one comparable string: names, order, types and optional marks (#62).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k) where k = parameters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
Model.paramKey = (cmd) => cmd.paramDefs.map((p) => `${p.name}${p.optional ? '?' : ''}:${p.type || ''}`).join(',');

/* An event-triggered policy needs an implied read model unless it already reads, with
   from [...], a read model fed by its trigger event. The automation-reads-event rule and
   the board share it (#161); the board draws one only under the rule sets that teach the to-do read model. */
/**
 * Whether a policy needs an implied read model.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(f·(v + s)) where f = from reads, v = read models, s = sources per read model (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
Model.needsImpliedReadModel = (model, pol) => !!pol.trigger.event && !pol.from.some((f) => !!f.target && f.target.els.some((v) => v.sources.some((s) => s.name === pol.trigger.event)));

module.exports = Model;
