import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
// Measures the engine at 1x, 10x and 50x copies of twitter-pure (about 2.8, 26 and 136 kB), in both topologies.
// Run: node scripts/bench.js
const AR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(AR + '/package.json');
const { parse } = req('eventline-axi');
const m = await import(new URL('../src/index.js', import.meta.url));
const base = fs.readFileSync(AR + '/test/fixtures/twitter-pure.dsl', 'utf8');
// n copies with renamed contexts/boundaries/commands/events/views so the model grows
function scaled(n) {
  let out = '';
  for (let i = 0; i < n; i++) out += base.replace(/\b([A-Z][A-Za-z]+|[a-z]+(?:-[a-z]+)+|[a-z]+[A-Z][A-Za-z]*)\b/g, (w) => (/^(actor|system|readmodel|view|boundary|context|in|on|from|service|event|policy|reject|default|always|every)$/.test(w) ? w : w + 'X' + i)).replace(/^system[\s\S]*?\n\}\n/m, i ? '' : (s) => s);
  return out;
}
const app = m.createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
const time = (f, runs = 15) => { f(); const ts = []; for (let r = 0; r < runs; r++) { const t = performance.now(); f(); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return +ts[Math.floor(ts.length / 2)].toFixed(2); };
const rows = [];
for (const n of [1, 10, 50]) {
  const text = scaled(n);
  let draft;
  try { draft = m.importEventlineDsl(text, { parse, name: 'x' }).value; } catch (e) { rows.push({ n, error: e.message }); continue; }
  if (!draft) { rows.push({ n, error: m.importEventlineDsl(text, { parse, name: 'x' }).error.message.slice(0, 120) }); continue; }
  for (const topology of ['monolith', 'microservices']) {
    let doc = app.changeTopology(app.initialState(), topology).value;
    doc = app.importDraft(doc, draft).value;
    const reqs = [['architecture-users-grown', { from_rps: 20, to_rps: 800 }], ['architecture-latency-increased', { p95_ms: 900, read_heavy: true }], ['architecture-faulttolerance-required', { zones: 3 }], ['architecture-availabilitytarget-set', { nines: 99.999 }], ['architecture-trafficburst-detected', { multiplier: 10, duration_min: 15 }]];
    for (const [name, params] of reqs) doc = app.recordRequirement(doc, { name, params }).value;
    const v = m.project(doc);
    const enc = m.encodeDocument(doc);
    rows.push({ n, kB: +(text.length / 1024).toFixed(1), topology, nodes: v.nodes.length, edges: v.edges.length,
      parse_ms: time(() => parse(text)), import_ms: time(() => m.importEventlineDsl(text, { parse, name: 'x' })),
      project_ms: time(() => m.project(doc)), edit_ms: time(() => m.project(app.recordRequirement(doc, { name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 900 } }).value)),
      open_ms: time(() => m.decodeDocument(enc), 7) });
  }
}
console.log(JSON.stringify(rows, null, 1));
