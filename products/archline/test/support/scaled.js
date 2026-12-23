// The bench documents (spec 005, FR-006): n renamed copies of twitter-pure, shared by scripts/bench.js and the tests.
import fs from 'node:fs';

const base = fs.readFileSync(new URL('../fixtures/twitter-pure.dsl', import.meta.url), 'utf8');
const KEYWORDS = /^(actor|system|readmodel|view|boundary|context|in|on|from|service|event|policy|reject|default|always|every)$/;

// n copies with renamed contexts, boundaries, commands, events and views, so the model grows.
export function scaled(n) {
  let out = '';
  for (let i = 0; i < n; i++) out += base.replace(/\b([A-Z][A-Za-z]+|[a-z]+(?:-[a-z]+)+|[a-z]+[A-Z][A-Za-z]*)\b/g, (w) => (KEYWORDS.test(w) ? w : w + 'X' + i)).replace(/^system[\s\S]*?\n\}\n/m, i ? '' : (s) => s);
  return out;
}

// A bench document (spec 009 FR-016): the draft imported in a topology, with a default load, an availability target
// and zones written as .arch choices, in place of the requirements spec 005 recorded.
export function benchDocument(app, draft, topology) {
  const must = (r) => { if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`); return r.value; };
  let doc = must(app.changeTopology(app.initialState(), topology));
  doc = must(app.importDraft(doc, draft));
  doc = must(app.setDefaultLoad(doc, '800 rps'));
  doc = must(app.setTarget(doc, '99.999%'));
  return must(app.setZones(doc, 3));
}

// The edit loop (FR-016): a load on one command through createArchline, so the timeline entry's two projections count,
// then the view of the result.
export function editLoop(app, project, doc) {
  const operation = doc.draft.commands[0].name;
  return project(app.setOperation(doc, { kind: 'C', operation, scale: '900 rps', consistency: null }).value);
}
