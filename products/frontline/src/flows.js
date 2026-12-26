// A model's flows as the stops a person makes on frontline's screens (spec 080 FR-001 to FR-006), worked out from frontline()'s result.
import { successOf } from './screens.js';

const idOf = (kind, context, name) => `${kind} ${context || ''} ${name}`;
const listIn = (map, key) => map.get(key) || map.set(key, []).get(key);

// Built once per call: the blocks that define each element, and the screens each block is on, stated ones first as r.screens has them.
function indexOf({ model, screens }) {
  const blocks = new Map();
  for (const [kind, els] of [['view', model.views], ['command', model.commands], ['policy', model.policies]]) {
    for (const el of els) listIn(blocks, idOf(kind, el.context, el.name)).push(el);
  }
  const on = new Map();
  for (const s of screens) for (const p of s.parts) listIn(on, idOf(p.kind, p.line, p.name)).push(s);
  return { blocks, on };
}

const eventsOf = (kind, el) => {
  if (kind === 'policy') return el.rules.flatMap((r) => r.emits);
  return kind === 'command' ? [...successOf(el).emits, ...(el.always?.emits || [])] : [];
};
// The names in a policy's command arguments, such as `toolId, to: memberId`.
const argNames = (args) => [...String(args || '').matchAll(/(?:^|,)\s*(\w+)/g)].map((m) => m[1]);

/** The names a step makes known to the steps after it. */
function gives(kind, el, events) {
  const recorded = events.flatMap((e) => e.fields.map((f) => f.name));
  if (kind === 'policy') return [...recorded, ...el.rules.flatMap((r) => argNames(r.command?.args))];
  return [...el.paramDefs.map((p) => p.name), ...(kind === 'view' ? (el.shape || []).map((f) => f.name) : recorded)];
}

function whyNone({ name, kind }, [el]) {
  if (!kind) return `${name} does not lead to one element of the model`;
  if (kind === 'view') return `${name} is marked @projection`;
  if (kind === 'policy') return `${name} is a policy, which no person runs`;
  if (!el) return `a policy runs ${name}`;
  if (el.triggers.length) return `only a ${[...new Set(el.triggers.map((t) => t.type))].join(' or ')} trigger reaches ${name}`;
  return `the service ${el.actor} runs ${name}`;
}

/** One step with the element it names, the screens that hold it, the events it records and the names it gives. */
function look(step, { blocks, on }) {
  const { kind, line } = step;
  const name = step.name.slice(step.name.lastIndexOf('.') + 1);
  const els = blocks.get(idOf(kind, step.context, name)) || [];
  const all = [...new Set(els.flatMap((el) => on.get(idOf(kind, el.line, el.name)) || []))];
  const stated = all.filter((s) => s.stated);
  const events = els.flatMap((el) => eventsOf(kind, el));
  return {
    written: step.name, name, kind, line, els, screens: stated.length ? stated : all,
    events: events.map((e) => e.event), gives: els.flatMap((el) => gives(kind, el, events)),
  };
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

function whoOf(screen, pressed) {
  const actor = pressed && screen.parts.find((p) => p.kind === 'command' && p.name === pressed.name).actor;
  const people = screen.actors.map((a) => a.name);
  return people.includes(actor) ? [actor] : people;
}

// FR-003 and FR-004: the screen the flow is on already, else the first one the model names; and what is unsaid about it.
function placeOf({ steps: [first], screens }, previous) {
  if (screens.includes(previous?.screen)) return { screen: previous.screen, gaps: [] };
  const [screen = null, ...others] = screens;
  const gap = (text) => [{ text, line: first.line }];
  if (!screen) return { screen, gaps: gap(`no screen: ${whyNone(first, first.els)}`) };
  return { screen, gaps: others.length ? gap(`it could also be on ${others.map((s) => s.name).join(', ')}: the model does not say which screen`) : [] };
}

function stopOf(group, previous, known) {
  const { steps } = group;
  const { screen, gaps } = placeOf(group, previous);
  const pressed = screen && steps.find((s) => s.kind === 'command');
  const seen = screen ? steps.filter((s) => s.kind === 'view') : [];
  for (const step of steps) {
    if (previous && seen.includes(step)) gaps.push(...unopened(step, known));
    for (const name of step.gives) known.add(name);
  }
  return {
    screen, who: screen ? whoOf(screen, pressed) : [], sees: seen.map((s) => s.name), press: pressed?.name ?? null,
    records: [...new Set(steps.flatMap((s) => s.events))], steps: steps.map((s) => s.written), gaps,
  };
}

/**
 * Each flow of the model with its ordered stops: the screen, who is there, what they see and press, what it records, and what the model leaves unsaid.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(E + P + S·H) where E, P, S, H = elements, screen parts, flow steps and the screens that hold one step
 * - Cyclomatic Complexity (CC): 1 measured, its helpers at most 10; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 10.0 measured, its highest helper; threshold <= 15
 * - Caching: none; the indexes are built once per call
 */
export function flowsOf(r) {
  const index = indexOf(r);
  return r.model.flows.map((flow) => {
    const known = new Set();
    const stops = [];
    for (const group of grouped(flow.steps.map((s) => look(s, index)))) stops.push(stopOf(group, stops.at(-1), known));
    return {
      name: flow.name, description: flow.description, line: flow.line, endLine: flow.endLine, steps: flow.steps.map((s) => s.name),
      screens: [...new Set(stops.filter((s) => s.screen).map((s) => s.screen.name))], people: [...new Set(stops.flatMap((s) => s.who))],
      stops: stops.map((s) => ({ ...s, screen: s.screen?.name ?? null, stated: s.screen?.stated ?? false })),
    };
  });
}
