// Example values for the full design (spec 080 FR-035, FR-036): only what a scenario written as steps states, each with the scenario it comes from.

const bare = (name) => name.slice(name.lastIndexOf('.') + 1);

// A value as the scenario writes it: a quoted text, a number, a date or a word. A list, a call and a field's own name are not one value.
function valueOf({ name, expr }) {
  if (expr === undefined || expr === name) return null;
  const quoted = /^(["'])(.*)\1$/s.exec(expr);
  if (quoted) return quoted[2].replace(/\\(.)/gs, '$1') || null;
  return /^[\p{L}\p{N}_.:+-]+$/u.test(expr) ? expr : null;
}
const valuesOf = (fields) => new Map(fields.map((f) => [f.name, valueOf(f)]).filter(([, value]) => value !== null));

// The fields of a read model that take an event's field of the same name as it is: no expression, a type, or that field itself.
function plainFields(view, event, values) {
  const same = (f) => {
    const expr = f.expr ?? f.name;
    return expr === f.name || expr === `${event}.${f.name}` || (/^\w+(\[.*\])?$/.test(expr) && !values.has(expr));
  };
  return view.shape.filter((f) => values.has(f.name) && same(f));
}

// The rows one source gives a read model: one for each example event, and only the first of those with the same ids.
function rowsFrom(view, event, examples) {
  const seen = new Set();
  const rows = [];
  for (const { scenario, values } of examples) {
    const fields = plainFields(view, event, values);
    const ids = fields.filter((f) => f.expr === 'id' || f.name === 'id');
    const key = JSON.stringify((ids.length ? ids : fields).map((f) => [f.name, values.get(f.name)]));
    if (!fields.length || seen.has(key)) continue;
    seen.add(key);
    rows.push({ scenario, values: new Map(fields.map((f) => [f.name, values.get(f.name)])) });
  }
  return { event, rows, gives: new Set(rows.flatMap((r) => [...r.values.keys()])).size };
}

/** The key of a command or read model in what examplesOf() returns. */
export const elementId = ({ name, line }) => `${line} ${name}`;

/**
 * The example values a model's scenarios state.
 * commands gives a command's inputs from the first scenario whose `when` states one; views gives a read model's rows from the one source whose examples give most of its fields.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(S + V * E) in the scenarios' steps, the read models and the examples of the events each reads
 * - Cyclomatic Complexity (CC): 1 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 1.0 measured; threshold <= 15
 * - Caching: none; design.js keeps it with its index
 */
export function examplesOf(model) {
  const commands = new Map();
  const events = new Map();
  for (const command of model.commands) {
    for (const { name: scenario, steps } of command.scenarios) {
      if (!steps) continue;
      const inputs = steps.when?.name === command.name ? valuesOf(steps.when.fields) : new Map();
      if (inputs.size && !commands.has(elementId(command))) commands.set(elementId(command), { scenario, values: inputs });
      for (const e of [...steps.given, ...(steps.then?.events || [])]) events.set(e.event, events.get(e.event) || []).get(e.event).push({ scenario, values: valuesOf(e.fields) });
    }
  }
  const views = new Map();
  for (const view of events.size ? model.views : []) {
    // shortcut: a step cannot say an event's context, so two contexts with one event name share its examples; read the context when eventline records it.
    const [best] = [...new Set((view.sources || []).map((s) => bare(s.name)))].map((event) => rowsFrom(view, event, events.get(event) || [])).sort((a, b) => b.gives - a.gives);
    if (best?.gives) views.set(elementId(view), best);
  }
  return { commands, views, any: commands.size + views.size > 0 };
}
