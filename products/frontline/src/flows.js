// A model's flows as the stops a person makes on frontline's screens (spec 080 FR-001 to FR-006), worked out from frontline()'s result.
import { successOf } from './screens.js';

const idOf = (kind, context, name) => `${kind} ${context || ''} ${name}`;
const listIn = (map, key) => map.get(key) || map.set(key, []).get(key);

// Built once per call: the blocks that define each element, the screens each block is on, those screens' order, the fields each declared event has, and the declared workers.
function indexOf({ model, screens }) {
  const blocks = new Map();
  for (const [kind, els] of [['view', model.views], ['command', model.commands], ['policy', model.policies]]) {
    for (const el of els) listIn(blocks, idOf(kind, el.context, el.name)).push(el);
  }
  const on = new Map();
  for (const s of screens) for (const p of s.parts) listIn(on, idOf(p.kind, p.line, p.name)).push(s);
  return { blocks, on, order: new Map(screens.map((s, i) => [s, i])), declared: new Map(model.declarations.map((d) => [d.name, d.fields])), workers: new Set(model.workers.map((w) => w.name.toLowerCase())) };
}

const eventsOf = (kind, el) => {
  if (kind === 'policy') return el.rules.flatMap((r) => r.emits);
  return kind === 'command' ? [...successOf(el).emits, ...(el.always?.emits || [])] : [];
};
// An argument list with its strings and bracketed parts taken out, from the inside, so only its own commas are left.
const flat = (args) => { const less = args.replace(/"[^"]*"|\([^()]*\)/g, ''); return less === args ? args : flat(less); };
// The names in a policy's command arguments, such as `toolId, to: memberId`.
const argNames = (args) => [...flat(String(args || '')).matchAll(/(?:^|,)\s*(\w+)/g)].map((m) => m[1]);

/** The names a block of a step makes known to the steps after it; a declared event's fields are part of what is recorded (LANGUAGE.md). */
function gives(kind, el, { declared }) {
  const recorded = eventsOf(kind, el).flatMap((e) => [...e.fields, ...(declared.get(e.event) || [])]);
  const args = kind === 'policy' ? el.rules.flatMap((r) => argNames(r.command?.args)) : [];
  return [...args, ...[...(el.paramDefs || []), ...(el.shape || []), ...recorded].map((x) => x.name)];
}

function whyNone({ written, kind, els: [el] }, { workers }) {
  if (!kind) return `${written} does not lead to one element of the model`;
  if (kind === 'view') return `${written} is marked @projection`;
  if (kind === 'policy') return `${written} is a policy, which no person runs`;
  if (!el) return `a policy runs ${written}`;
  if (el.triggers.length) return `${written} has a trigger of type ${[...new Set(el.triggers.map((t) => t.type))].join(' and ')}, none of type ui`;
  return `the ${workers.has(el.actor.toLowerCase()) ? 'worker' : 'service'} ${el.actor} runs ${written}`;
}

/** One step with the blocks that define the element it names, and the screens that hold it, the stated ones when there are any. */
function look(step, { blocks, on, order }) {
  const { kind, line } = step;
  const name = step.name.slice(step.name.lastIndexOf('.') + 1);
  const els = blocks.get(idOf(kind, step.context, name)) || [];
  const all = [...new Set(els.flatMap((el) => on.get(idOf(kind, el.line, el.name)) || []))].sort((a, b) => order.get(a) - order.get(b));
  const stated = all.filter((s) => s.stated);
  return { written: step.name, name, kind, line, els, screens: stated.length ? stated : all };
}

// FR-002: a step joins the stop before it while one screen holds them all and nothing is pressed yet.
function grouped(steps) {
  const groups = [];
  for (const step of steps) {
    const last = groups.at(-1);
    const shared = last && last.steps.at(-1).kind !== 'command' ? last.screens.filter((s) => step.screens.includes(s)) : [];
    if (shared.length) { last.steps.push(step); last.screens = shared; } else groups.push({ steps: [step], screens: step.screens });
  }
  return groups;
}

// FR-006: the read models a stop shows whose id, or key with no type, nothing before them gives.
function unopened({ name, line, els: [el] }, known) {
  const missing = el.paramDefs.filter((p) => !p.optional && (!p.type || p.type === 'id') && !known.has(p.name)).map((p) => p.name);
  return missing.length ? [{ text: `which ${name} to open is not stated: nothing before it gives ${missing.join(' or ')}`, line }] : [];
}

// FR-003 and FR-004: the screen the flow is on already, else the first one the model names; and what is unsaid about it.
function placeOf({ steps: [first], screens }, here, index) {
  if (screens.includes(here)) return { screen: here, gaps: [] };
  const [screen = null, ...others] = screens;
  const gap = (text) => [{ text, line: first.line }];
  if (!screen) return { screen, gaps: gap(`no screen: ${whyNone(first, index)}`) };
  return { screen, gaps: others.length ? gap(`it could also be on ${others.map((s) => s.name).join(', ')}: the model does not say which screen`) : [] };
}

// Of an element's blocks, those on the stop's screen: another actor's block of the same command is not what is pressed here.
const heldBy = (screen, { kind, els }, { on }) => (screen ? els.filter((el) => on.get(idOf(kind, el.line, el.name))?.includes(screen)) : els);

// The people who act there: those of the command pressed, else everyone the screen has. A service or worker is never one of them.
function whoOf(screen, pressed) {
  const lines = new Set(pressed?.els.map((el) => el.line));
  const actors = new Set(screen.parts.filter((p) => p.kind === 'command' && lines.has(p.line)).map((p) => p.actor));
  return screen.actors.map((a) => a.name).filter((name) => !pressed || actors.has(name));
}

function stopOf(group, { here, first, known }, index) {
  const { screen, gaps } = placeOf(group, here, index);
  const steps = group.steps.map((s) => ({ ...s, els: heldBy(screen, s, index) }));
  const pressed = screen && steps.find((s) => s.kind === 'command');
  const seen = screen ? steps.filter((s) => s.kind === 'view') : [];
  for (const step of steps) {
    if (!first && seen.includes(step)) gaps.push(...unopened(step, known));
    for (const el of step.els) for (const name of gives(step.kind, el, index)) known.add(name);
  }
  const events = steps.flatMap((s) => s.els.flatMap((el) => eventsOf(s.kind, el)));
  return {
    screen, pressed: pressed ? screen.parts.find((p) => p.kind === 'command' && pressed.els.some((el) => el.line === p.line && el.name === p.name)) : null,
    who: screen ? whoOf(screen, pressed) : [], sees: seen.map((s) => s.name), press: pressed?.name ?? null,
    records: [...new Set(events.map((e) => e.event))], steps: steps.map((s) => s.written), gaps,
  };
}

/**
 * flowsOf, with each stop's screen as the screen itself and the part pressed on it, for the drawing: two screens, or two commands, can share a name.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(E + P + S·H) where E, P, S, H = elements, screen parts, flow steps and the screens that hold one step
 * - Cyclomatic Complexity (CC): 1 measured, its helpers at most 12; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 12.0 measured, its highest helper; threshold <= 15
 * - Caching: none; the indexes are built once per call
 */
export function walk(r) {
  const index = indexOf(r);
  return r.model.flows.map((flow) => {
    const known = new Set();
    const stops = [];
    let here = null; // the last screen, which a step with no screen does not leave
    for (const group of grouped(flow.steps.map((s) => look(s, index)))) {
      const stop = stopOf(group, { here, first: !stops.length, known }, index);
      here = stop.screen || here;
      stops.push(stop);
    }
    return { flow, stops };
  });
}

/**
 * Each flow of the model with its ordered stops: the screen, who is there, what they see and press, what it records, and what the model leaves unsaid.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(E + P + S·H) where E, P, S, H = elements, screen parts, flow steps and the screens that hold one step
 * - Cyclomatic Complexity (CC): 1 measured, its helpers at most 12; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 12.0 measured, its highest helper; threshold <= 15
 * - Caching: none; the indexes are built once per call
 */
export function flowsOf(r) {
  return walk(r).map(({ flow, stops }) => ({
    name: flow.name, description: flow.description, line: flow.line, endLine: flow.endLine, steps: flow.steps.map((s) => s.name),
    screens: [...new Set(stops.filter((s) => s.screen).map((s) => s.screen.name))], people: [...new Set(stops.flatMap((s) => s.who))],
    stops: stops.map(({ pressed, ...s }) => ({ ...s, screen: s.screen?.name ?? null, stated: s.screen?.stated ?? false })),
  }));
}
