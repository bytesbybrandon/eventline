// Example values for the full design (spec 080 FR-035, FR-036): only what a scenario written as steps states, each with the scenario it comes from.

import { isList } from './screens.js';

// The same escapes as eventline's own quoted texts.
const unescaped = (text) => text.replace(/\\(["\\n])/g, (_, c) => (c === 'n' ? '\n' : c));
const WORD = /^[\p{L}\p{N}_][\p{L}\p{N}_-]*$/u;
const NUMBER_OR_TIME = /^(-?\d+(\.\d+)?|\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:?\d\d)?)$/;

// A value as the scenario writes it: a quoted text, a number, a date or a word. A list, a call, a sum and another field's name are not one value.
function valueOf(expr, names) {
  const quoted = /^"((?:[^"\\]|\\.)*)"$/s.exec(expr ?? '');
  if (quoted) return unescaped(quoted[1]) || null;
  const stated = expr !== undefined && expr !== 'null' && !names.has(expr) && (WORD.test(expr) || NUMBER_OR_TIME.test(expr));
  return stated ? expr : null;
}
function valuesOf(fields) {
  const names = new Set(fields.map((f) => f.name));
  return new Map(fields.map((f) => [f.name, valueOf(f.expr, names)]).filter(([, value]) => value !== null));
}

// The fields of a read model that take an event's field of the same name as it is: no expression, a type, or that field itself. A word that names another field of the event is that field.
function plainFields(view, { name, fields }) {
  const same = (f) => {
    const expr = f.expr ?? f.name;
    return expr === f.name || expr === `${name}.${f.name}` || (/^\w+(\[.*\])?$/.test(expr) && !fields.has(expr));
  };
  return view.shape.filter(same);
}

// The rows one source gives a read model: one for each example event. A list has only the first of those with the same ids.
function rowsFrom(view, source) {
  const plain = plainFields(view, source);
  const seen = new Set();
  const rows = [];
  for (const { scenario, values } of source.examples) {
    const fields = plain.filter((f) => values.has(f.name));
    const ids = fields.filter((f) => f.expr === 'id' || f.name === 'id');
    const key = JSON.stringify((ids.length ? ids : fields).map((f) => [f.name, values.get(f.name)]));
    if (!fields.length || (isList(view.query?.returns) && seen.has(key))) continue;
    seen.add(key);
    rows.push({ scenario, values: new Map(fields.map((f) => [f.name, values.get(f.name)])) });
  }
  return { event: source.name, rows, gives: new Set(rows.flatMap((r) => [...r.values.keys()])).size };
}

/** The key of a command or read model in what examplesOf() returns. */
export const elementId = ({ name, line }) => `${line} ${name}`;

// Every scenario written as steps, with the command it sits under.
const stepsOf = (model) => model.commands.flatMap((command) => command.scenarios.filter((s) => s.steps).map((s) => ({ command, scenario: s.name, steps: s.steps })));

function inputsOf(all) {
  const commands = new Map();
  for (const { command, scenario, steps } of all) {
    const values = steps.when?.name === command.name ? valuesOf(steps.when.fields) : new Map();
    // The values that lead to a refusal are kept apart, under its state.
    for (const key of [elementId(command), `${elementId(command)} reject:${steps.then?.reject}`]) if (values.size && !commands.has(key)) commands.set(key, { scenario, values });
  }
  return commands;
}

// What the model says it records, or declares, in each context.
function recordings(model) {
  const from = (context, emits) => emits.map((e) => ({ context: context ?? null, event: e.event, fields: e.fields }));
  return [
    ...model.commands.flatMap((c) => [...c.branches, ...(c.always ? [c.always] : [])].flatMap((b) => from(c.context, b.emits))),
    ...model.policies.flatMap((p) => p.rules.flatMap((rule) => from(p.context, rule.emits))),
    ...model.declarations.flatMap((d) => from(d.context, [{ event: d.name, fields: d.fields }])),
  ];
}

// Every event with its field names and its examples. A step cannot say an event's context, so an event that several contexts record is taken from the context of the scenario.
function eventsOf(model, all) {
  const homes = new Map();
  const recorded = recordings(model);
  for (const r of recorded) homes.set(r.event, homes.get(r.event) || new Set()).get(r.event).add(r.context);
  const keyOf = (event, context) => (homes.get(event)?.size > 1 ? `${context}.${event}` : event);
  const events = new Map();
  const at = (event, context) => {
    const key = keyOf(event, context ?? null);
    return events.set(key, events.get(key) || { name: event, fields: new Set(), examples: [] }).get(key);
  };
  for (const r of recorded) for (const f of r.fields) at(r.event, r.context).fields.add(f.name);
  for (const { command, scenario, steps } of all) {
    for (const e of [...steps.given, ...(steps.then?.events || [])]) {
      const found = at(e.event, command.context);
      for (const f of e.fields) found.fields.add(f.name);
      found.examples.push({ scenario, values: valuesOf(e.fields) });
    }
  }
  return at;
}

function bestSource(view, eventOf) {
  const sources = new Set((view.sources || []).map((s) => eventOf(s.name, view.context)));
  return [...sources].map((source) => rowsFrom(view, source)).sort((a, b) => b.gives - a.gives)[0];
}

/**
 * The example values a model's scenarios state.
 * commands gives a command's inputs from the first scenario whose `when` states one, and under `<id> reject:<code>` from the first that ends in that refusal; views gives a read model's rows from the one source whose examples give most of its fields.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(S + V * E) in the scenarios' steps, the read models and the examples of the events each reads
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: none; design.js keeps it with its index
 */
export function examplesOf(model) {
  const all = stepsOf(model);
  const commands = inputsOf(all);
  if (!all.length) return { commands, views: new Map(), any: false };
  const eventOf = eventsOf(model, all);
  const views = new Map(model.views.map((view) => [elementId(view), bestSource(view, eventOf)]).filter(([, best]) => best?.gives));
  return { commands, views, any: all.some(({ steps }) => [steps.when, ...steps.given, ...(steps.then?.events || [])].some((step) => step && valuesOf(step.fields).size)) };
}
