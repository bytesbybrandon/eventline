// Screens from a parsed model and its front overlay: stated ones from ui triggers (contract 1.1), suggested ones from read models (contract 1.2).
import kernel from '@productline/kernel';

const ui = (el) => (el.triggers || []).filter((t) => t.type === 'ui');
export const keyOf = (kind, el) => kernel.ids.elementKey({ kind, name: el.name, id: el.id });
const NONE = {};
/**
 * The front facts of an element, by name. Making the key costs more than the lookup, so read them once per element.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: none
 */
export const factsOf = (overlay, kind, el) => overlay.elements[keyOf(kind, el)] ?? NONE;
/**
 * The line of an element's annotation, or null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(A) in the element's own annotations
 * - Cyclomatic Complexity (CC): 4 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 4.0 measured; threshold <= 15
 * - Caching: none
 */
export const lineOf = (el, ns, name) => (el.namespaced || []).find((a) => a.namespace === ns && a.name === name)?.line ?? null;
/**
 * The parameters that say which one of a read model to show, which nobody types: its required ids and keys with no type, less those of the signed-in person.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(K) in its parameters
 * - Cyclomatic Complexity (CC): 1 measured, its callback at most 4; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 4.0 measured; threshold <= 15
 * - Caching: none
 */
export function keysOf(overlay, view) {
  const { session = [] } = factsOf(overlay, 'view', view);
  return view.paramDefs.filter((p) => !p.optional && (!p.type || p.type === 'id') && !session.includes(p.name)).map((p) => p.name);
}

/**
 * Whether a read model gives rows: only then are cards, opens, filters and row buttons drawn.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: none
 */
export const isList = (returns) => returns === 'list' || returns === 'page';
// Indexes built once per parsed model, which is read-only, so each lookup is O(1) rather than a scan per element.
const indexes = new WeakMap();
const reader = (p) => ({ policy: p, timer: Boolean(p.trigger && p.trigger.schedule) });
function indexOf(model) {
  if (!indexes.has(model)) {
    // Reversed, so the first actor of a name wins, as a find would pick it.
    const actors = new Map((model.actors || []).toReversed().map((a) => [a.name.toLowerCase(), a]));
    const components = new Set([...(model.services || []), ...(model.workers || [])].map((s) => s.name.toLowerCase()));
    const readers = new Map();
    for (const p of model.policies || []) {
      for (const name of new Set((p.from || []).map((f) => f.name))) {
        if (!readers.has(name)) readers.set(name, []);
        readers.get(name).push(reader(p));
      }
    }
    indexes.set(model, { actors, components, readers });
  }
  return indexes.get(model);
}

/**
 * The declared actor of a name; eventline matches actors without regard to case (LANGUAGE.md), so `user` is the declared `User`.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(1) after an O(A + S + P·F) index per model, A, S, P, F = actors, services, policies and from entries
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: the per-model index, in a WeakMap keyed by the read-only model
 */
export const actorOf = (model, name) => indexOf(model).actors.get(String(name).toLowerCase()) || null;

/**
 * Whether a name is a declared service or worker, a component inside the system and not a person (contract 1.1 rule 12).
 * A name also declared as an actor is an actor, as eventline's actorKind has it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(1) after the per-model index
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: the per-model index
 */
export const isComponent = (model, name) => !actorOf(model, name) && indexOf(model).components.has(String(name).toLowerCase());

/**
 * The commands a person starts that nothing in the model says how to reach: check 1 reports them, and suggested screens offer them.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(C) in the commands, after the per-model index
 * - Cyclomatic Complexity (CC): 1 measured, its callback 3; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 3.0 measured; threshold <= 15
 * - Caching: the per-model index
 */
export const unreached = (model) => model.commands.filter((c) => c.actor && !c.triggers.length && !isComponent(model, c.actor));

/** A field's type: a plain word such as text, or the function of an expression such as count(...). */
function typeOf(expr) {
  const m = /^(\w+)(\(|$)/.exec(String(expr ?? ''));
  return m ? m[1] : null;
}

let split = { text: null, lines: [] };
/**
 * The line of a policy that names a read model in its from clause, else the policy's own line.
 * shortcut: parse() gives a policy's from clause no line, so this searches the model text; drop it when eventline records that line (plan, Owner items).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(L) in the policy's lines, after one O(text) split per model text
 * - Cyclomatic Complexity (CC): 6 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 6.0 measured; threshold <= 15
 * - Caching: the last text's lines
 */
export function fromLine(policy, name, text) {
  // The last text's lines are kept, so a run over one model splits it once rather than once per policy.
  if (split.text !== text) split = { text, lines: String(text ?? '').split('\n') };
  const { lines } = split;
  const word = new RegExp(`\\b${name}\\b`);
  for (let n = policy.line; n <= policy.endLine; n++) {
    const line = (lines[n - 1] || '').replace(/\/\/.*$/, '');
    if (word.test(line)) return n;
  }
  return policy.line;
}

/**
 * The policies that read a read model, with the kind of trigger they have.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(1) after the per-model index
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: the per-model index
 */
export function readersOf(model, view) {
  return indexOf(model).readers.get(view.name) || [];
}

// What only a list has. FR-031: its filters are the values a person asks it for; an id is not typed by a person.
const listFacts = (view, { cards = false, opens = null, session = [] }) => ({
  cards, opens, filters: view.paramDefs.filter((p) => p.type && p.type !== 'id' && !session.includes(p.name)).map((p) => ({ name: p.name, type: p.type, optional: p.optional })),
});
// The names in @front.session that the element has; check 5 reports the others.
const sessionOf = (el, { session = [] }) => session.filter((name) => el.paramDefs.some((p) => p.name === name));

function viewPart(model, overlay, view, trigger, text) {
  const returns = view.query ? view.query.returns : null;
  const facts = factsOf(overlay, 'view', view);
  const { empty = null, aside = false } = facts;
  const gaps = returns ? [] : [{ text: 'one, list or page not stated', line: view.line }];
  for (const { policy, timer } of readersOf(model, view)) {
    const line = fromLine(policy, view.name, text);
    gaps.push({ text: `also read by a ${timer ? 'timer ' : ''}policy (:${line}): meant for people?`, line });
  }
  return {
    kind: 'view', name: view.name, context: view.context ?? null, events: (view.sources || []).map((s) => bare(s.name)), label: trigger ? trigger.part : null, key: view.params,
    fields: view.shape.map((f) => ({ name: f.name, type: typeOf(f.expr) })),
    returns, async: view.update === 'async', empty,
    aside, session: sessionOf(view, facts), ...(isList(returns) ? listFacts(view, facts) : { cards: false, opens: null, filters: [] }),
    gaps, line: view.line, endLine: view.endLine,
  };
}

function refusalsOf(command, messages) {
  const messageLine = lineOf(command, 'front', 'message');
  return command.branches.filter((b) => b.reject).map((b) => ({
    code: b.reject, reason: b.guard, line: b.line,
    message: Object.hasOwn(messages, b.reject) ? messages[b.reject] : null, messageLine,
  }));
}

/**
 * A command's success state: its default branch, or its last branch when none is marked default.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(B) in the command's branches
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: none
 */
export const successOf = (command) => command.branches.find((b) => b.default) || command.branches[command.branches.length - 1];

const bare = (name) => name.slice(name.lastIndexOf('.') + 1);
// The events a command records when it reads nothing first: it adds a row to a list built from one of them, and acts on none.
const addsOf = (c) => (c.on?.length || c.from?.length ? [] : [...c.branches, ...(c.always ? [c.always] : [])].flatMap((b) => b.emits.map((e) => bare(e.event))));

function commandPart(model, overlay, command, trigger) {
  const success = successOf(command);
  const facts = factsOf(overlay, 'command', command);
  const { message = {}, aside = false } = facts;
  return {
    kind: 'command', name: command.name, actor: actorOf(model, command.actor)?.name ?? command.actor,
    label: trigger && [trigger.part, trigger.route].filter(Boolean).join(' · '),
    planned: command.annotations.planned === true, returns: Boolean(command.returns),
    params: command.paramDefs.map((p) => ({ name: p.name, type: p.type, optional: p.optional })),
    aside, session: sessionOf(command, facts),
    boundaryKey: command.boundary?.args || null, reads: (command.from || []).map((f) => f.name), adds: addsOf(command),
    refusals: refusalsOf(command, message), successLine: success.line,
    line: command.line, endLine: command.endLine,
  };
}

/** What the read models on a screen supply a command: their keys. */
const supplied = (parts) => new Set(parts.filter((x) => x.kind === 'view').flatMap((p) => p.key));

/**
 * A screen's parts of one kind, each element once: two triggers can put one element on a screen twice, and what the model leaves unsaid about it is said once.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(P) in the screen's parts
 * - Cyclomatic Complexity (CC): 1 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 1.0 measured; threshold <= 15
 * - Caching: none
 */
export const elementsOn = (screen, kind) => [...new Map(screen.parts.filter((p) => p.kind === kind).map((p) => [`${p.line} ${p.name}`, p])).values()];

// The lists of a screen that have a field, by the field's name.
function holdersOf(screen) {
  const holders = new Map();
  for (const list of elementsOn(screen, 'view').filter((p) => isList(p.returns))) {
    for (const name of new Set(list.fields.map((f) => f.name))) holders.set(name, [...(holders.get(name) || []), list]);
  }
  return holders;
}

/** FR-032: the one list whose rows a command is a button on, and the parameters a row gives it; null leaves it a form. A command the author puts in the side column stays one, and so does one whose key a record on the screen has: it acts on that record. One that adds a row stays one too. */
function rowOf(command, holders, records) {
  const isId = (p) => !command.session.includes(p.name) && holders.has(p.name);
  const key = command.params.find((p) => p.name === command.boundaryKey && (!p.type || p.type === 'id') && isId(p));
  if (!key || command.aside || records.has(key.name)) return null;
  const all = holders.get(key.name);
  const [list, ...others] = all.length > 1 ? all.filter((l) => command.reads.includes(l.name) || command.reads.includes(`${l.context}.${l.name}`)) : all;
  if (!list || others.length || command.adds.some((event) => list.events.includes(event))) return null;
  const gives = command.params.filter((p) => p === key || (p.type === 'id' && isId(p) && holders.get(p.name).includes(list))).map((p) => p.name);
  return { list: list.name, line: list.line, gives };
}

/** Inputs, keys and gaps of each command once its screen's parts are known. */
function finish(screen, model) {
  const given = supplied(screen.parts);
  const holders = holdersOf(screen);
  // A record of the signed-in person is not the one a command here is about.
  const records = new Set(screen.parts.filter((p) => p.kind === 'view' && !isList(p.returns)).flatMap((p) => p.key.filter((name) => !p.session.includes(name))));
  const hasView = screen.parts.some((p) => p.kind === 'view');
  for (const p of screen.parts.filter((x) => x.kind === 'command')) {
    p.row = rowOf(p, holders, records);
    const asked = p.params.filter((x) => !p.session.includes(x.name));
    const has = (x) => given.has(x.name) || Boolean(p.row?.gives.includes(x.name));
    p.keyedBy = asked.filter(has).map((x) => x.name);
    p.inputs = asked.filter((x) => !has(x));
    p.gaps = p.inputs.filter((x) => x.type === 'id').map((x) => ({ text: `${x.name} typed by the person: nothing on screen supplies it`, line: p.line, input: x.name }));
    p.success = p.returns || hasView ? null : { text: 'nothing shown: no @returns, no read model here', line: p.successLine };
  }
  const actors = [...new Set(screen.parts.filter((p) => p.kind === 'command' && !isComponent(model, p.actor)).map((p) => p.actor))];
  screen.actors = actors.map((name) => ({ name, line: actorOf(model, name)?.line ?? null }));
  screen.gaps = !actors.length && hasView ? [{ text: 'who reads it not stated', line: null }] : [];
  if (!screen.stated) screen.copy = screen.parts.map((p) => `@trigger(type=ui, name="${screen.name}", part="${p.name}")`);
  return screen;
}

function stated(model, overlay, text) {
  const screens = new Map();
  const add = (name, part) => {
    if (!screens.has(name)) screens.set(name, { name, stated: true, parts: [] });
    screens.get(name).parts.push(part);
  };
  const elements = [...model.views.map((v) => ['view', v]), ...model.commands.map((c) => ['command', c])].sort((a, b) => a[1].line - b[1].line);
  for (const [kind, el] of elements) {
    for (const t of ui(el)) add(t.name, kind === 'view' ? viewPart(model, overlay, el, t, text) : commandPart(model, overlay, el, t));
  }
  return [...screens.values()];
}

function suggested(model, overlay, text) {
  const views = model.views.filter((v) => !ui(v).length && !v.annotations?.projection);
  const screens = views.map((v) => ({ name: `${v.name}Screen`, stated: false, parts: [viewPart(model, overlay, v, null, text)], key: v.params || [] }));
  const forms = [];
  for (const c of unreached(model)) {
    const params = new Set(c.params || []);
    const homes = screens.filter((s) => s.key.every((k) => params.has(k)));
    for (const s of homes) s.parts.push(commandPart(model, overlay, c, null));
    if (!homes.length) forms.push({ name: `${c.name[0].toUpperCase()}${c.name.slice(1)}Screen`, stated: false, parts: [commandPart(model, overlay, c, null)], line: c.line });
  }
  return [...screens, ...forms].map(({ key, line, ...s }) => s);
}

/** Commands that get no screen: those a policy, or a declared service or worker, runs, and those reached only by an endpoint, cli or agent trigger (contract 1.1 rule 12). */
function noScreen(model) {
  const out = [];
  for (const p of model.policies || []) {
    for (const r of p.rules || []) {
      if (r.command) out.push({ name: r.command.name, by: [r.worker, p.trigger && p.trigger.schedule].filter(Boolean).join(', '), line: p.line, endLine: p.endLine });
    }
  }
  // A component's command that a policy also runs is already listed, with the policy.
  const listed = new Set(out.map((n) => n.name));
  for (const c of model.commands.filter((x) => (x.triggers || []).length && !ui(x).length)) {
    out.push({ name: c.name, by: [...new Set(c.triggers.map((t) => t.type))].join(', '), line: c.line, endLine: c.endLine });
  }
  for (const c of model.commands.filter((x) => x.actor && !x.triggers.length && isComponent(model, x.actor) && !listed.has(x.name))) {
    out.push({ name: c.name, by: c.actor, line: c.line, endLine: c.endLine });
  }
  return out.sort((a, b) => a.line - b.line);
}

/** FR-029: the names of the other screens with a list whose rows open each screen; only a screen the model names can be opened. */
function linked(screens) {
  const named = new Map(screens.filter((s) => s.stated).map((s) => [s.name, s]));
  for (const s of screens) s.openedFrom = [];
  for (const s of screens) {
    for (const p of elementsOn(s, 'view')) {
      const target = p.opens === null || !p.fields.length ? null : named.get(p.opens); // with no fields there is no row to open
      if (target && target !== s && !target.openedFrom.includes(s.name)) target.openedFrom.push(s.name);
    }
  }
  return screens;
}

/** Every screen of the model, stated first in the order of their first trigger, then suggested ones; and the commands with no screen. */
export function screensOf(model, overlay, text) {
  return {
    screens: linked([...stated(model, overlay, text), ...suggested(model, overlay, text)].map((s) => finish(s, model))),
    noScreen: noScreen(model),
  };
}
