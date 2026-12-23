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

export const BENCH_REQUIREMENTS = [
  ['architecture-users-grown', { from_rps: 20, to_rps: 800 }],
  ['architecture-latency-increased', { p95_ms: 900, read_heavy: true }],
  ['architecture-faulttolerance-required', { zones: 3 }],
  ['architecture-availabilitytarget-set', { nines: 99.999 }],
  ['architecture-trafficburst-detected', { multiplier: 10, duration_min: 15 }],
];

// A bench document: the draft imported in a topology, with the five bench requirements recorded.
export function benchDocument(app, draft, topology) {
  let doc = app.changeTopology(app.initialState(), topology).value;
  doc = app.importDraft(doc, draft).value;
  for (const [name, params] of BENCH_REQUIREMENTS) doc = app.recordRequirement(doc, { name, params }).value;
  return doc;
}
