'use strict';

const Model = require('../model');
const { linkIssues } = require('../diagram/links');
const { names: argNames, keys: sourceKeys } = require('./profile');
const { SERVICE_KINDS } = require('../keywords');
const { serviceKind } = require('../summary');
const { splitTop } = require('../parser');
const { idIssues, policyWho } = require('./ids');

const NAMING = {
  kebab: { re: /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/, hint: '{aggregate}-{verb}' },
  pascal: { re: /^[A-Z][A-Za-z0-9]*$/, hint: 'PascalCase, like AccountCreated' },
};

const TRIGGER_TYPES = ['ui', 'endpoint', 'cli', 'agent'];
const ROUTE = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \/\S*$/;

const finding = (severity, rule, message, line) => ({ severity, rule, message, line: line || '' });
/* In DCB a decision's consistency boundary is the query it reads, so a tag query states one, as in Name(key) does. */
const hasTagQuery = (cmd) => cmd.on.some((f) => f.tags);
/* A command states its consistency scope with a tag query or a written append condition (its in boundary is checked apart). */
const statesScope = (cmd) => hasTagQuery(cmd) || Boolean(cmd.append);

/* What every rule may look up: read model names, whether any trigger is stated, the commands a policy invokes, which commands have a default branch, and each boundary's key counts. */
function facts(model) {
  return {
    viewNames: new Set(model.views.map((v) => v.name)),
    anyTrigger: model.commands.some((c) => c.triggers.length) || model.views.some((v) => v.triggers.length),
    cmdBox: (c) => Model.box(model, 'command', c), // commands of one name in two contexts are two commands (#51)
    invoked: new Set(model.policies.flatMap((p) => p.rules.map((r) => r.command && Model.refBox(r.command)).filter(Boolean))),
    withDefault: new Set(model.commands.filter((c) => c.branches.some((b) => b.default)).map((c) => `${c.actor}>${Model.box(model, 'command', c)}`)),
  };
}

/* A @trigger route is checked only when it has one: cli and agent triggers take none, and the rest must read METHOD /path. */
const routeIssue = (t, who, line) => {
  if (!t.route) return [];
  if (t.type === 'cli' || t.type === 'agent') return [finding('warn', 'trigger-route', `${who} gives a route for a ${t.type} trigger; only ui and endpoint triggers have one`, line)];
  return ROUTE.test(t.route) ? [] : [finding('warn', 'trigger-route', `${who} has route "${t.route}". Write METHOD /path, like POST /audits/{id}/fail.`, line)];
};

/* The @trigger annotations of a command or read model. */
const triggerIssues = (triggers, who, line) => triggers.flatMap((t) => [
  ...(t.name ? [] : [finding('warn', 'trigger-name', `${who} has a @trigger with no name`, line)]),
  ...(TRIGGER_TYPES.includes(t.type) ? [] : [finding('warn', 'trigger-type', `${who} has a @trigger of type "${t.type || ''}". Use ${TRIGGER_TYPES.join(', ')}.`, line)]),
  ...routeIssue(t, who, line),
]);

/* Scenarios need a name and a body, and two of one statement need different names. */
function scenarioIssues(list, who) {
  const out = [];
  const seen = new Set();
  for (const s of list) {
    if (!s.name.trim()) out.push(finding('warn', 'scenario-name', `${who} has a scenario with no name`, s.line));
    if (!s.text.trim()) out.push(finding('warn', 'scenario-empty', `${who} has an empty scenario "${s.name}"`, s.line));
    if (seen.has(s.name)) out.push(finding('warn', 'scenario-duplicate', `${who} has two scenarios named "${s.name}"`, s.line));
    seen.add(s.name);
  }
  return out;
}

/* The event-naming style the system block asks for, kebab by default. */
const eventStyle = (model) => (model.system && model.system.attrs['event-naming']) || 'kebab';

/* Every event name matches the naming style, and the style is one we know. */
function namingIssues(model) {
  const style = eventStyle(model);
  if (style === 'none') return [];
  if (!NAMING[style]) return [finding('warn', 'event-naming', `Unknown event-naming "${style}". Use kebab, pascal or none.`, model.system && model.system.line)];
  return [...model.events.keys()].filter((ev) => !NAMING[style].re.test(ev)).map((ev) => finding('warn', 'event-naming', `Event "${ev}" does not match ${NAMING[style].hint}`));
}

/* command-inputs and no-events. */
function inputIssues(cmd, id) {
  const out = [];
  if (!cmd.on.length && !cmd.from.length) out.push(finding('info', 'command-inputs', `Command "${id}" lists no facts it needs (fine for a command that creates something)`, cmd.line));
  if (!Model.recordedEvents(cmd).size) out.push(finding('warn', 'no-events', cmd.always ? `Command "${id}" never records an event: every outcome refuses, so its always events are never recorded` : `Command "${id}" never records an event; every command records at least one on its happy path`, cmd.line));
  return out;
}

/**
 * default-rejects, rejection-as-event, missing-default (none beside an always edge, #185), always-repeated, then the branch order rules.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(β·m) where β = branches, m = emits of a branch and of the always edge (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
function branchIssues(cmd, id, f) {
  const out = [];
  for (const b of cmd.branches) {
    if (b.default && b.reject) out.push(finding('warn', 'default-rejects', `Command "${id}" refuses on its --[default]--> branch with ${b.reject}; the default branch should record events`, b.line));
    for (const e of b.emits) {
      if (/(-rejected|Rejected)$/.test(e.event)) out.push(finding('info', 'rejection-as-event', `Command "${id}" emits "${e.event}". If nothing is recorded, write --[...]--> reject CODE instead`, b.line));
    }
  }
  if (!cmd.always && !f.withDefault.has(`${cmd.actor}>${f.cmdBox(cmd)}`)) out.push(finding('warn', 'missing-default', `Command "${id}" has no --[default]--> branch`, cmd.line));
  return [...out, ...alwaysRepeated(cmd, id), ...branchOrderIssues(cmd, id)];
}

/* always-repeated: a branch that records, by name, an event its always edge records too, once per branch and event. */
function alwaysRepeated(cmd, id) {
  if (!cmd.always) return [];
  const always = new Set(cmd.always.emits.map((e) => e.event));
  return cmd.branches.flatMap((b) => [...new Set(b.emits.map((e) => e.event))].filter((e) => always.has(e)).map((e) => finding('warn', 'always-repeated', `Command "${id}" records "${e}" on its --[${b.default ? 'default' : b.guard}]--> branch and on its --[always]--> edge, so one write records it twice. Remove it from the branch.`, b.line)));
}

/* What a branch does, for a message: refusing with CODE, recording [a, b] or recording nothing. */
const outcome = (b) => (b.reject ? `refusing with ${b.reject}` : b.emits.length ? `recording [${b.emits.map((e) => e.event).join(', ')}]` : 'recording nothing');

/**
 * duplicate-default, default-not-last, empty-guard and duplicate-guard for one declaration block, at most one per branch
 * in that order. The always edge is not in cmd.branches, so it never counts.
 *
 * PERFORMANCE BUDGET:
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(b) where b = branches of the block, one pass; the Map and message text are built only when needed
 * - Cyclomatic Complexity (CC): 9 measured; target <= 12
 */
function branchOrderIssues(cmd, id) {
  const out = [];
  if (cmd.branches.length < 2 && cmd.branches[0] && cmd.branches[0].guard !== '') return out;
  let first = null;
  let defaults = 0;
  const at = (b, n) => `(branch ${n}, ${outcome(b)})`;
  cmd.branches.forEach((b, i) => {
    const n = i + 1;
    if (b.default && defaults++) out.push(finding('warn', 'duplicate-default', `Command "${id}" has default ${defaults} of its --[default]--> branches ${at(b, n)}; only the first default can run. Remove it or give it a guard.`, b.line));
    else if (defaults && !b.default) out.push(finding('warn', 'default-not-last', `Command "${id}" has --[${b.guard}]--> ${at(b, n)} after its --[default]--> branch; branches are tried in order, so it can never run. Move the default to the end.`, b.line));
    else if (b.guard === '') out.push(finding('warn', 'empty-guard', `Command "${id}" has an empty guard --[]--> ${at(b, n)}; write the condition, or --[default]--> for the happy path.`, b.line));
    else if (b.guard !== null && first && first.has(b.guard)) out.push(finding('warn', 'duplicate-guard', `Command "${id}" repeats the guard --[${b.guard}]--> of branch ${first.get(b.guard)} ${at(b, n)}; the earlier branch always wins, so this one can never run. Merge them or change one condition.`, b.line));
    else if (b.guard !== null) (first || (first = new Map())).set(b.guard, n);
  });
  return out;
}

/* on-facts, from-facts, and per read strong-async-read, lagging-guard or freshness, then list-read-guard. */
function factIssues(cmd, id, f) {
  const out = [];
  for (const x of cmd.on) {
    if (f.viewNames.has(x.name)) out.push(finding('error', 'on-facts', `Command "${id}" lists read model "${x.name}" in on [...]; on takes events, from takes read models`, cmd.line));
  }
  for (const x of cmd.from) {
    if (x.target) out.push(...readIssue(cmd, id, x, x.target.els[0]), ...listReadIssue(cmd, id, x, x.target.els[0]));
    else if (!x.matches.length && !x.lost) out.push(finding('warn', 'from-facts', `Command "${id}" reads "${x.name}" in from [...], but no such read model is declared`, cmd.line)); // an ambiguous read is ambiguous-name's
  }
  return out;
}

/* At most one of strong-async-read, lagging-guard (never for an inline read model) and freshness for one read of a declared read model. */
function readIssue(cmd, id, x, view) {
  if (x.freshness === 'strong' && view.update === 'async') return [finding('warn', 'strong-async-read', `Command "${id}" reads read model "${x.name}" @strong, but ${x.name} is @update(async), so it can lag the write`, cmd.line)];
  const lag = view.update === 'inline' ? null : laggingGuard(cmd, x);
  if (lag) return [finding('warn', 'lagging-guard', `Command "${id}" decides "${lag}" from read model "${x.name}", which may lag its events, so two requests can both pass. Read the events with a * fact in on [...] and branch on count(...), or mark the read @strong if ${x.name} is updated in the same write`, cmd.line)];
  return x.freshness ? [] : [finding('info', 'freshness', `Command "${id}" reads read model "${x.name}" without @fresh<>, @eventual or @strong`, cmd.line)];
}

const escapeRegExp = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* A whole word in a guard; - counts as a word character, so request does not match inside request-logged. */
const names = (guard, word) => new RegExp(`(^|[^\\w-])${escapeRegExp(word)}(?![\\w-])`).test(guard);

/* A whole word followed by . and a word in a guard: a field read, as in m.targetId. */
const readsField = (guard, word) => new RegExp(`(^|[^\\w-])${escapeRegExp(word)}\\.[\\w-]`).test(guard);

/**
 * list-read-guard: the first guard that reads a field of a read whose read model returns a list or page.
 * Policies process a list read model row by row and are not checked.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(β) per read where β = branches, one regex test each (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6 measured; threshold <= 10
 * - Caching: none
 */
function listReadIssue(cmd, id, x, view) {
  const size = view.query && view.query.returns;
  if (size !== 'list' && size !== 'page') return [];
  const key = x.alias || x.name;
  const g = cmd.branches.find((b) => b.guard && readsField(b.guard, key));
  return g ? [finding('warn', 'list-read-guard', `Command "${id}" decides "${g.guard}" from a field of read model "${x.name}", which returns a ${size} of rows per key, so the guard reads a set as one record. Ask about the whole set with count(${key}), read a one read model keyed by both values, or decide from the events with a * fact in on [...] and count(...)`, cmd.line)] : [];
}

/* lagging-guard: the first guard that uses a non-@strong read and names no event the command reads in on [...], or null. */
function laggingGuard(cmd, read) {
  if (read.freshness === 'strong') return null;
  const key = read.alias || read.name;
  const events = cmd.on.flatMap((o) => [o.name, o.alias].filter(Boolean));
  const g = cmd.branches.find((b) => b.guard && names(b.guard, key) && !events.some((e) => names(b.guard, e)));
  return g ? g.guard : null;
}

/* "2", "1 or 2", "1, 2 or 3" followed by key or keys. */
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* boundary-arity: the binding supplies as many arguments, split as the parser splits a declaration's keys, as the boundary's one declaration has keys (#51). */
function arityIssue(cmd, id, keys) {
  const n = splitTop(cmd.boundary.args).length;
  if (n === keys) return [];
  const name = cmd.boundary.name;
  return [finding('warn', 'boundary-arity', `Command "${id}" binds boundary ${name} with ${plural(n, 'argument')}, but ${name} declares ${plural(keys, 'key')}`, cmd.line)];
}

/**
 * unknown-actor, unknown-boundary, boundary-arity and command-boundary.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(a) per command where a = length of the binding's argument text, split once; the boundary comes resolved from lib/scopes.js (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: the resolved boundary, set once per parse by Model.finalize
 */
function placementIssues(model, cmd, id, f) {
  const out = [];
  if (model.actorKind(cmd.actor) === 'unknown') out.push(finding('info', 'unknown-actor', `"${cmd.actor}" in "${cmd.name}" is neither a declared actor nor a system external`, cmd.line));
  if (cmd.boundary) {
    const b = cmd.boundary.target;
    if (b) out.push(...arityIssue(cmd, id, b.els[0].params.length));
    else if (!cmd.boundary.matches.length && !cmd.boundary.lost) out.push(finding('error', 'unknown-boundary', `Command "${id}" is in boundary "${cmd.boundary.name}", which is not declared`, cmd.line));
  } else if (model.boundaries.length && !statesScope(cmd)) out.push(finding('info', 'command-boundary', `Command "${id}" does not state a boundary, a tag query or an append condition (add: in BoundaryName(key), a #tag: value query in on [...], or @append(...))`, cmd.line));
  return out;
}

/* An @optional on fact: a plain fact must have happened, so point to its * form; a * fact can already be empty. */
function optionalOnMessage(id, f) {
  if (f.wildcard) return `Command "${id}" marks on [...] fact "${f.name}*" @optional; a * fact can already be empty, so drop @optional`;
  const args = [...(f.tags || []).map((t) => `#${t.name}: ${t.expr}`), ...(f.args ? [f.args] : [])].join(', ');
  const star = `${f.name}*${args ? `(${args})` : ''}`;
  return `Command "${id}" marks on [...] fact "${f.name}" @optional; a plain on fact must have happened. To decide on something that may not have happened, read ${star} and branch on count(${f.name}), or read a read model with from [...]`;
}

/* source-system and optional-on. */
function sourceIssues(cmd, id) {
  const out = [];
  if (cmd.source && !cmd.source.system) out.push(finding('warn', 'source-system', `Command "${id}" has a @source with no system`, cmd.line));
  for (const f of cmd.on.filter((x) => x.optional)) out.push(finding('warn', 'optional-on', optionalOnMessage(id, f), cmd.line));
  return out;
}

/* command-trigger: once any statement says how it is reached, every command should, unless a policy invokes it. */
const triggerHint = (cmd, id, f) => (f.anyTrigger && !cmd.triggers.length && !f.invoked.has(f.cmdBox(cmd))
  ? [finding('info', 'command-trigger', `Command "${id}" does not say what is used to reach it (add: @trigger(type=ui, name="..."))`, cmd.line)]
  : []);

/* Every command rule, in the order a command's findings have always come in. */
const commandIssues = (model, f) => model.commands.flatMap((cmd) => {
  const id = `${cmd.actor} -> ${cmd.name}`;
  return [
    ...inputIssues(cmd, id), ...branchIssues(cmd, id, f), ...factIssues(cmd, id, f), ...placementIssues(model, cmd, id, f),
    ...triggerIssues(cmd.triggers, `Command "${id}"`, cmd.line), ...sourceIssues(cmd, id), ...scenarioIssues(cmd.scenarios, `Command "${id}"`), ...triggerHint(cmd, id, f),
  ];
});

/* query-returns and projection-trigger. */
function queryIssues(view) {
  const out = [];
  if (view.query && !['one', 'list', 'page'].includes(view.query.returns)) out.push(finding('warn', 'query-returns', `Read model "${view.name}" has @query returns "${view.query.returns || ''}". Use one, list or page.`, view.line));
  if (view.annotations.projection && view.triggers.length) out.push(finding('warn', 'projection-trigger', `Read model "${view.name}" is a @projection, which is never shown, but has a @trigger`, view.line));
  return out;
}

/* Every read model rule, in order. */
function viewIssues(model, f) {
  return model.views.flatMap((view) => [
    ...(view.sources.length ? [] : [finding('warn', 'view-sources', `Read model "${view.name}" has no source events`, view.line)]),
    ...triggerIssues(view.triggers, `Read model "${view.name}"`, view.line),
    ...queryIssues(view),
    ...scenarioIssues(view.scenarios, `Read model "${view.name}"`),
    ...view.sources.filter((s) => f.viewNames.has(s.name)).map((s) => finding('error', 'view-from-view', `Read model "${view.name}" projects from read model "${s.name}"; read models project from events`, view.line)),
    ...(view.update === 'inline' ? inlineIssues(model, view, f) : []),
  ]);
}

/* "context Billing", "contexts A, B and C", with outside any context last: where an event is recorded, in context block order. */
function recordedWhere(model, contexts) {
  const named = model.contexts.map((c) => c.name).filter((n) => contexts.has(n));
  const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
  const parts = [named.length ? `in ${named.length > 1 ? 'contexts' : 'context'} ${list(named)}` : '', contexts.has(undefined) ? 'outside any context' : ''].filter(Boolean);
  return `is recorded only ${parts.join(' and ')}`;
}

/* inline-foreign-event: an inline read model folds an event that no command or policy of its own store records. A store is a context, or the model outside any context. */
function inlineIssues(model, view, f) {
  const out = [];
  // a read model source is view-from-view's error, not an event
  for (const name of new Set(view.sources.map((s) => s.name).filter((n) => !f.viewNames.has(n)))) {
    // every source is in model.events: finalize records each read model's sources
    const contexts = new Set(model.events.get(name).emittedBy.map((by) => by.context));
    if (contexts.has(view.context)) continue;
    const where = contexts.size ? recordedWhere(model, contexts) : 'nothing in the model records';
    out.push(finding('warn', 'inline-foreign-event', `Read model "${view.name}" is @update(inline) but folds "${name}", which ${where}, so no write in its store updates it in the same transaction`, view.line));
  }
  return out;
}

/* How a policy's findings name it. */

/* from-facts and policy-guard for every policy. */
function policyIssues(model, f) {
  return model.policies.flatMap((pol) => {
    const who = policyWho(pol);
    return [
      ...pol.from.filter((x) => !x.target && !x.matches.length && !x.lost).map((x) => finding('warn', 'from-facts', `Policy ${who} reads "${x.name}" in from [...], but no such read model is declared`, pol.line)),
      ...(pol.trigger.event ? pol.rules.filter((r) => !r.guard).map((r) => finding('info', 'policy-guard', `Policy ${who} has an unguarded rule`, r.line)) : []),
    ];
  });
}

/* unpublished-event: a context reads an event another context emits but does not publish. */
function contextIssues(model) {
  const out = [];
  const ctxByName = new Map(model.contexts.map((c) => [c.name, c]));
  for (const ev of model.events.values()) {
    const emitters = new Set(ev.emittedBy.map((x) => x.context).filter(Boolean));
    for (const use of ev.consumedBy) {
      if (!use.context || emitters.size === 0 || emitters.has(use.context)) continue;
      for (const from of emitters) {
        if (!ctxByName.get(from).publishes.includes(ev.name)) out.push(finding('warn', 'unpublished-event', `Context ${use.context} reads "${ev.name}" from ${from}, which does not list it in publishes`));
      }
    }
  }
  return out;
}

/**
 * service-kind: a service's kind is not one of SERVICE_KINDS; a missing, bare or empty kind is no kind.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s) where s = services; one includes over the four kinds each (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Largest nested function: CC 3 measured (branch cov 100%, CRAP 3.0), the per-service arrow
 * - Caching: none
 */
function serviceIssues(model) {
  return model.services.flatMap((s) => {
    const kind = serviceKind(s);
    return !kind || SERVICE_KINDS.includes(kind) ? [] : [finding('warn', 'service-kind', `Service ${s.name} has kind "${kind}". Use ${SERVICE_KINDS.join(', ')}.`, s.line)];
  });
}

/* Actor and service declarations by lower-case name: [{ kind: 'an actor' | 'a service', line }]. */
function declaredKinds(model) {
  const out = new Map();
  const add = (kind) => (x) => { const k = x.name.toLowerCase(); out.set(k, [...(out.get(k) || []), { kind, line: x.line }]); };
  model.actors.forEach(add('an actor'));
  model.services.forEach(add('a service'));
  return out;
}

/**
 * worker-kind-conflict: a worker name also declared as an actor or service (case ignored); worker-unused: no policy rule runs it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(a + s + w + p·r) where a = actors, s = services, w = workers, p·r = policy rules (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
function workerIssues(model) {
  if (!model.workers.length) return [];
  const others = declaredKinds(model);
  const run = Model.runWorkers(model);
  const out = [];
  for (const w of model.workers) {
    for (const o of others.get(w.name.toLowerCase()) || []) out.push(finding('error', 'worker-kind-conflict', `${w.name} is declared as a worker (line ${w.line}) and ${o.kind} (line ${o.line})`, w.line));
    if (!run.has(w.name)) out.push(finding('warn', 'worker-unused', `worker ${w.name} is declared but no policy runs it`, w.line));
  }
  return out;
}

/* assumed-events, boundaries and the @link rules. */
function modelIssues(model) {
  const assumed = model.assumedEvents();
  return [
    ...(assumed.length ? [finding('info', 'assumed-events', `No command or policy emits: ${assumed.join(', ')}. The model assumes these facts.`)] : []),
    ...(model.boundaries.length === 0 && model.commands.length && !model.commands.some(statesScope) ? [finding('info', 'boundaries', 'No boundary declared and no command queries events by tag or states an append condition; state a boundary, a tag query or an append condition to give commands a consistency scope')] : []),
    ...linkIssues(model).map((i) => finding(i.severity, i.rule, i.message, i.line)),
  ];
}

/**
 * unsourced-tag-value: a tag reads a name the declaration's field list lacks. tags-on-recording: @tags where an event is recorded, which nothing reads.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(d·t·a + c·β·m + p·r·m) where d = declarations, t = tags, a = names per tag, c = commands, β = branches, m = emits, p = policies, r = rules (derived by reading the code)
 * - Cyclomatic Complexity (CC): 9 measured; target <= 8, over budget
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 9.0 measured; threshold <= 10
 * - Caching: none
 */
function tagIssues(model) {
  const out = [];
  for (const d of model.declarations) {
    if (!d.tags) continue;
    const fields = new Set(d.fields.map((x) => x.name));
    for (const t of d.tags) {
      for (const n of t.fields.filter((x) => !fields.has(x))) out.push(finding('warn', 'unsourced-tag-value', `Tag "${t.name}" on event "${d.name}" reads "${n}", which the event's field list does not have. Add it to the fields or change the tag.`, d.line));
    }
  }
  const recorded = (emits, line) => emits.filter((e) => e.annotations && 'tags' in e.annotations).forEach((e) => {
    const decl = model.events.get(e.event).declared;
    out.push(finding('warn', 'tags-on-recording', decl
      ? `Event "${e.event}" has @tags where it is recorded; tags are read only from the declaration. Move them to "event ${e.event}" (line ${decl.line}).`
      : `Event "${e.event}" has @tags where it is recorded; tags are read only from a declaration. Declare it: event ${e.event} { ... } @tags(...).`, line));
  });
  for (const cmd of model.commands) for (const b of Model.recordings(cmd)) recorded(b.emits, b.line);
  for (const pol of model.policies) for (const r of pol.rules) recorded(r.emits, r.line);
  return out;
}

const CONFIDENCE_LEVELS = ['high', 'medium', 'low'];
const CONFIDENCE_KEYS = new Set(['level', 'reason', 'asOf', '_']);

/**
 * What is wrong with a recording's @confidence as the parser keeps it: true (bare), a string (<...>), keys with positional values under _, or a list (written twice).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k) where k = keys in the annotation (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function confidenceProblems(c) {
  if (Array.isArray(c)) return ['@confidence is written more than once'];
  if (c === true) return ['the level is missing'];
  if (typeof c === 'string') return ['a value without a key', 'the level is missing'];
  return [
    ...(c._ ? ['a value without a key'] : []),
    ...(!('level' in c) ? ['the level is missing'] : CONFIDENCE_LEVELS.includes(c.level) ? [] : [`level "${c.level}" is not high, medium or low`]),
    ...Object.keys(c).filter((k) => !CONFIDENCE_KEYS.has(k)).map((k) => `unknown key ${k}`),
  ];
}

/* How confidence-placement names each kind of statement that keeps annotations. */
const CONFIDENCE_STATEMENTS = [
  ['commands', (c) => `command "${c.actor} -> ${c.name}"`],
  ['boundaries', (b) => `boundary "${b.name}"`],
  ['views', (v) => `read model "${v.name}"`],
  ['policies', (p) => `policy ${policyWho(p)}`],
  ['declarations', (d) => `event declaration "${d.name}"`],
];

/**
 * confidence-placement: @confidence on a statement, where it means nothing. confidence-level: a recording's @confidence that cannot be read.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s + c·β·m + p·r·m) where s = statements, c = commands, β = branches, m = emits, p = policies, r = rules (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function confidenceIssues(model) {
  const out = [];
  confidencePlacement(model, out);
  confidenceRecordings(model, out);
  return out;
}

/* confidence-placement on every statement that keeps annotations. CC 5, 100% branch coverage, CRAP 5.0, measured. */
function confidencePlacement(model, out) {
  for (const [kind, what] of CONFIDENCE_STATEMENTS) {
    for (const st of model[kind]) {
      if (st.annotations && 'confidence' in st.annotations) out.push(finding('warn', 'confidence-placement', `@confidence on ${what(st)} means nothing there; confidence belongs on an event where it is recorded, as in [event { ... } @confidence(level="low")].`, st.line));
    }
  }
}

/* confidence-level on every recording: branches, always edges and policy rules, walked in place with no Model.recordings copies. CC 6, 100% branch coverage, CRAP 6.0, measured. */
function confidenceRecordings(model, out) {
  const recorded = (emits, line) => {
    for (const e of emits) if (e.annotations && 'confidence' in e.annotations) confidenceLevel(out, e, line);
  };
  for (const cmd of model.commands) {
    for (const b of cmd.branches) recorded(b.emits, b.line);
    if (cmd.always) recorded(cmd.always.emits, cmd.always.line);
  }
  for (const pol of model.policies) for (const r of pol.rules) recorded(r.emits, r.line);
}

/* confidence-level for one recording that carries @confidence. */
function confidenceLevel(out, e, line) {
  const problems = confidenceProblems(e.annotations.confidence);
  if (problems.length) out.push(finding('warn', 'confidence-level', `@confidence on event "${e.event}" cannot be read: ${problems.join('; ')}. Write @confidence(level="high" | "medium" | "low") with an optional reason and asOf.`, line));
}

/**
 * unknown-tag-query and unsourced-tag-query: a queried tag the event declares, with a value the command's inputs supply.
 * Inputs are the parameters, the in boundary arguments and the @dedupe/@correlate keys; nothing read from on or from counts,
 * because the query is computed before the decision reads anything.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·(o·q·(a + d) + p)) where c = commands, d = declared tags per event, o = on facts, q = tags per fact, a = names per tag value, p = parameters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none; a command with no tag query is skipped after one scan of its on facts
 */
function tagQueryIssues(model) {
  const out = [];
  for (const cmd of model.commands.filter(hasTagQuery)) {
    const inputs = new Set([...cmd.params.map((p) => p.replace(/\?$/, '')), ...argNames(cmd.boundary && cmd.boundary.args), ...sourceKeys(cmd.annotations)]);
    for (const f of cmd.on.filter((x) => x.tags)) out.push(...factTagIssues(model, cmd, f, inputs));
  }
  return out;
}

/* One tag-querying fact: unknown-tag-query for each tag its event does not declare (once when the event is not declared), then unsourced-tag-query. */
function factTagIssues(model, cmd, f, inputs) {
  const decl = model.events.get(f.name).declared; // every on fact's event is in model.events
  const declared = ((decl && decl.tags) || []).map((t) => t.name);
  const unknown = decl
    ? f.tags.filter((t) => !declared.includes(t.name)).map((t) => finding('warn', 'unknown-tag-query', `Command "${cmd.name}" queries tag "${t.name}" of event "${f.name}", which declares ${declared.length ? `the tags ${declared.join(', ')}` : 'no tags'}. Add it to the declaration's @tags or query a declared tag.`, cmd.line))
    : [finding('warn', 'unknown-tag-query', `Command "${cmd.name}" queries tags of event "${f.name}", which is not declared. Declare it with its tags: event ${f.name} { ... } @tags(...).`, cmd.line)];
  const unsourced = f.tags.flatMap((t) => t.fields.filter((n) => !inputs.has(n)).map((n) => finding('warn', 'unsourced-tag-query', `Tag query "${t.name}" on event "${f.name}" in command "${cmd.name}" reads "${n}", which is not a command input. Add it to the parameters or compute the query from them.`, cmd.line)));
  return [...unknown, ...unsourced];
}

/**
 * unknown-append-item: an @append name that selects nothing or a shared alias, @append or @conflict on a command that reads nothing,
 * and @conflict with no append condition. guard-outside-append: a guard naming a fact left out of a written condition.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·β·m + a·(n·o + β·o)) where c = commands, β = branches, m = emits, a = commands with @append or @conflict, n = names, o = on facts (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: Model.boundaryEvents is built once per call, and only when some command writes @append or @conflict
 */
function appendIssues(model) {
  const cmds = model.commands.filter((c) => c.append || c.conflict);
  if (!cmds.length) return [];
  const bEvents = Model.boundaryEvents(model);
  return cmds.flatMap((cmd) => commandAppendIssues(cmd, bEvents));
}

/* One command's append findings: reads nothing, then @conflict with no condition, then each bad name, then guards. */
function commandAppendIssues(cmd, bEvents) {
  const err = (msg) => finding('error', 'unknown-append-item', msg, cmd.line);
  if (!cmd.on.length && !cmd.boundary) return [err(`Command "${cmd.name}" states ${cmd.append ? '@append' : '@conflict'} but reads nothing to protect. Read the events it decides from in on [...] or state in BoundaryName(key).`)];
  const out = cmd.append || cmd.boundary || hasTagQuery(cmd) ? [] : [err(`Command "${cmd.name}" states @conflict but has no append condition to handle a conflict on. Add @append(...), a tag query or in BoundaryName(key).`)];
  const cov = Model.appendCoverage(cmd, bEvents);
  if (!cov) return out;
  const can = appendNames(cmd);
  return [
    ...out,
    ...cov.unknown.map((n) => err(`Command "${cmd.name}" names "${n}" in @append, which selects nothing it reads. It can name ${can}.`)),
    ...cov.shared.map((n) => err(`Command "${cmd.name}" names alias "${n}" in @append, which several facts in on [...] share. Give each fact its own alias. It can name ${can}.`)),
    ...guardsOutside(cmd, cov.covered),
  ];
}

/* What an @append may name on this command: its tags as #name, aliases, events and boundary. */
function appendNames(cmd) {
  const all = [...cmd.on.flatMap((f) => (f.tags || []).map((t) => `#${t.name}`)), ...cmd.on.map((f) => f.alias).filter(Boolean), ...cmd.on.map((f) => f.name), ...(cmd.boundary ? [cmd.boundary.target ? cmd.boundary.target.name : cmd.boundary.name] : [])];
  return [...new Set(all)].join(', ');
}

/* guard-outside-append: once per guard and left-out item, by the item's alias or event name. */
function guardsOutside(cmd, covered) {
  const left = cmd.on.filter((f) => !covered.has(f));
  const out = [];
  for (const b of cmd.branches.filter((x) => x.guard)) {
    const items = new Set(left.filter((f) => (f.alias && names(b.guard, f.alias)) || names(b.guard, f.name)).map((f) => (f.alias && names(b.guard, f.alias) ? f.alias : f.name)));
    for (const item of items) out.push(finding('warn', 'guard-outside-append', `Command "${cmd.name}" decides "${b.guard}" from "${item}", which its @append(${cmd.append.join(', ')}) leaves out, so two concurrent requests can both pass. Add it to @append, or accept the finding with a reason.`, cmd.line));
  }
  return out;
}

/**
 * unknown-return: an @returns alternative whose event the command line never records. unsourced-return-field: a shape field
 * missing from the recording that builds the shape on a branch that returns it. Each line is checked on its own branches.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c + r·β·(a·m + k)) where c = commands, r = commands with @returns, β = branches, a = alternatives, m = emits, k = shape fields (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function returnIssues(model) {
  return model.commands.filter((c) => c.returns).flatMap((cmd) => [...unknownReturns(cmd), ...unsourcedReturns(model, cmd)]);
}

/* unknown-return: what a line records is its non-refusing branches' events, plus its always events when some branch does not refuse or no guarded branch matches. */
function unknownReturns(cmd) {
  const recorded = Model.recordedEvents(cmd);
  const has = recorded.size ? `records ${[...recorded].join(', ')}` : 'records nothing, because every outcome refuses or records no event';
  return cmd.returns.filter((a) => !recorded.has(a.event)).map((a) => finding('error', 'unknown-return', `Command "${cmd.name}" returns "${a.event}", which it never records; it ${has}. Return an event the command records, or record it.`, cmd.line));
}

/**
 * unsourced-return-field: once per shape and field, naming the first branch whose building recording lacks it, then the no-match
 * response (#185), which a branch finding for the same shape and field already covers.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(β·(a·m + s)) where β = branches, a = alternatives, m = emits, s = shape fields (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function unsourcedReturns(model, cmd) {
  const missing = new Map();
  const track = (r, who) => {
    if (!r || !r.alternative || !r.alternative.shape) return;
    const carried = carriedFields(model, r.emission);
    for (const field of r.alternative.fields) {
      const key = `${r.alternative.shape}\u0000${field}`;
      if (!carried.has(field) && !missing.has(key)) missing.set(key, { shape: r.alternative.shape, event: r.alternative.event, field, who });
    }
  };
  for (const b of cmd.branches) {
    const r = Model.responseOf(cmd, b);
    track(r, `the branch "${r && !b.emits.includes(r.emission) ? 'always' : b.default ? 'default' : b.guard}"`);
  }
  track(Model.noMatchResponse(cmd), 'when no guarded branch matches, the always edge');
  return [...missing.values()].map((m) => finding('warn', 'unsourced-return-field', `Command "${cmd.name}" returns field "${m.field}" of shape "${m.shape}" from "${m.event}", and ${m.who} records "${m.event}" without it. Record the field, or drop it from the shape.`, cmd.line));
}

/* The fields a recording carries: its own plain and computed names, else, with no field list, its event declaration's fields. */
function carriedFields(model, emission) {
  if (emission.payload !== undefined) return new Set(emission.fields.map((f) => f.name));
  const ev = model.events.get(emission.event);
  const declared = ev && ev.declared && ev.declared.fields;
  return new Set(declared || []);
}

/**
 * inline-await, then unknown-await and unrelated-await: a read model with @awaits declared @update(inline), once, then each @awaits name, on its line.
 * A name covers every command line of that name.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(v + c + w·(l·β·m + s)) where v = read models, c = commands, w = awaited names (inline-await is O(w) per read model), l = lines of a name, β·m = their emits, s = sources (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: the name-to-lines map is built once per call, and only when some read model has @awaits
 */
function awaitIssues(model) {
  const views = model.views.filter((v) => v.awaits);
  if (!views.length) return [];
  // Each awaited name comes resolved from lib/scopes.js; an ambiguous one is ambiguous-name's (#51).
  return views.flatMap((v) => [inlineAwait(v), ...v.awaitTargets.map((r) => (r.matches.length > 1 || r.lost ? null : awaitFinding(v, r.name, r.target ? r.target.els : [])))].filter(Boolean));
}

/* inline-await: an inline read model is current when the write returns, so a position wait on it waits for nothing. */
function inlineAwait(view) {
  if (view.update !== 'inline') return null;
  return finding('warn', 'inline-await', `Read model "${view.name}" is @update(inline), so it is already current when the write returns, and @awaits(${view.awaits.join(', ')}) waits for nothing. Drop @awaits, or declare the read model @update(async).`, view.line);
}

/* One awaited name: unknown-await when no line of it returns a position, else unrelated-await when the read model folds none of its events. */
function awaitFinding(view, name, lines) {
  const who = `Read model "${view.name}" awaits "${name}"`;
  if (!lines.length) return finding('error', 'unknown-await', `${who}, but no command is named "${name}". Name a command that states @position.`, view.line);
  if (!lines.some(Model.returnsPosition)) {
    const why = lines.some((c) => c.position) ? 'returns no position, because it can record nothing' : 'returns no position';
    return finding('error', 'unknown-await', `${who}, which ${why}. Add @position to "${name}", or name a command that records.`, view.line);
  }
  const recorded = new Set(lines.flatMap((c) => [...Model.recordedEvents(c)]));
  const sources = [...new Set(view.sources.map((s) => s.name))];
  if (sources.some((e) => recorded.has(e))) return null;
  return finding('warn', 'unrelated-await', `${who}, but it folds ${sources.join(', ') || 'nothing'} and "${name}" records ${[...recorded].join(', ')}, so the projection never moves for that write. Name a command whose events the read model folds.`, view.line);
}

/**
 * split-guard: a command whose scope accepts writes during a split and runs in two or more regions, refusing on history it reads,
 * so each region can pass the check on its own. Once per command, at its first such reject guard.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(b + c·(d + β·n)) where b = boundaries, c = commands, d = declarations of one boundary name, β = branches, n = names the command reads; O(1) with fewer than two regions (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: one map of boundary declarations per call
 */
function splitIssues(model) {
  const all = model.system ? model.system.regions.length : 0;
  if (all < 2) return [];
  return model.commands.flatMap((cmd) => {
    const scope = (cmd.boundary ? (cmd.boundary.target ? cmd.boundary.target.els : []) : [cmd]).find((x) => x.split === 'accept' && Model.regionCount(x, all) > 1);
    return scope ? splitFinding(cmd, scope === cmd ? 'the command' : `boundary ${cmd.boundary.name}`, Model.regionCount(scope, all)) : [];
  });
}

/**
 * The split-guard finding at the command's first reject guard that names a fact it reads in on [...] or from [...], or none.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(β·n) where β = branches, n = names the command reads in on [...] and from [...] (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function splitFinding(cmd, scope, count) {
  const read = [...cmd.on, ...cmd.from].flatMap((x) => [x.alias, x.name].filter(Boolean));
  for (const b of cmd.branches) {
    const fact = b.reject && b.guard && read.find((w) => names(b.guard, w));
    if (fact) return [finding('warn', 'split-guard', `Command "${cmd.actor} -> ${cmd.name}" rejects ${b.reject} on "${b.guard}" from "${fact}", but ${scope} accepts writes during a split across ${count} regions, so each region can pass the check on its own. State @split(refuse), keep the scope in one region with @cost(regions=1), or accept the finding with a reason.`, cmd.line)];
  }
  return [];
}

/**
 * Core rules: naming, inputs, branches, boundaries, triggers, contexts, links, tags, tag queries, append conditions, command responses and service kinds.
 * Each group is a pure function from the model to its findings; they are concatenated in the order findings have always come in.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·(β·m + o + f + t + s) + v·(s + t) + p·(f + r) + e·u·k + L) where c = commands, β = branches, m = emits, o and f = on and from facts, t = triggers, s = scenarios or sources, v = read models, p = policies, r = rules per policy, e = distinct events, u = consumers per event, k = contexts, L = linkIssues cost, plus the tags and emits once more for tagIssues, the on facts once more for tagQueryIssues, plus appendIssues, plus returnIssues, plus awaitIssues, plus s·u for inlineIssues (u = recordings per folded event), plus s = services for serviceIssues, plus splitIssues, plus b = boundaries once in facts() for their key counts and one splitTop of each command's binding (#66); linear in model size (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: facts() builds the lookups once per call
 */
/* How a finding names the element that writes a reference: a command, a policy or a read model. */
const referrer = (x) => (x.branches ? `Command "${x.actor} -> ${x.name}"` : x.rules ? `Policy ${policyWho(x)}` : `Read model "${x.name}"`);
const joined = (xs, last) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ${last} ${xs[xs.length - 1]}` : xs[0]);

/* ambiguous-name and unknown-context: the references lib/scopes.js could not resolve to one element (#51); flow steps are flow-step's. */
const nameIssues = (model) => model.nameIssues.map((r) => (r.context
  ? finding('error', 'unknown-context', `${referrer(r.holder)} ${r.verb} "${r.written}", but the model has no context "${r.context}"`, r.holder.line)
  : finding('error', 'ambiguous-name', `${referrer(r.holder)} ${r.verb} "${r.written}", which ${joined(r.matches.map((m) => m.context), 'and')} define; write ${joined(r.matches.map((m) => `"${m.context}.${m.name}"`), 'or')}`, r.holder.line)));

/**
 * command-signature-mismatch: a declaration whose parameter list (names, order, types, optional marks) differs from the
 * first declaration of its command name in the same context, or outside any context, #62.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c·k) where c = commands, k = parameters per command (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function signatureIssues(model) {
  const first = new Map();
  const out = [];
  const said = (c) => `${c.actor} -> ${c.name}(${c.params.join(', ')})`;
  for (const c of model.commands) {
    const k = `${c.context || ''}\u0000${c.name}`; // only within one context, or outside contexts; names across contexts are #51's
    const f = first.get(k);
    if (!f) first.set(k, c);
    else if (Model.paramKey(f) !== Model.paramKey(c)) out.push(finding('warn', 'command-signature-mismatch', `Command "${said(c)}" on line ${c.line} takes other parameters than "${said(f)}" on line ${f.line}; give one command one parameter list`, c.line));
  }
  return out;
}

function check(model) {
  const f = facts(model);
  return [...namingIssues(model), ...nameIssues(model), ...commandIssues(model, f), ...signatureIssues(model), ...viewIssues(model, f), ...policyIssues(model, f), ...contextIssues(model), ...modelIssues(model), ...tagIssues(model), ...confidenceIssues(model), ...tagQueryIssues(model), ...appendIssues(model), ...returnIssues(model), ...awaitIssues(model), ...serviceIssues(model), ...workerIssues(model), ...splitIssues(model), ...idIssues(model)];
}

module.exports = { coreIssues: check };
