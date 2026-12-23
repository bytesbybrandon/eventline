import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
// Measures the engine at 1x, 10x and 50x copies of twitter-pure (about 2.8, 26 and 136 kB), in both topologies.
// Run: node scripts/bench.js
const AR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(AR + '/package.json');
const { parse } = req('eventline-axi');
const m = await import(new URL('../src/index.js', import.meta.url));
const { scaled, benchDocument } = await import(new URL('../test/support/scaled.js', import.meta.url));
const app = m.createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
const time = (f, runs = 15) => { f(); const ts = []; for (let r = 0; r < runs; r++) { const t = performance.now(); f(); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return +ts[Math.floor(ts.length / 2)].toFixed(2); };
const rows = [];
for (const n of [1, 10, 50]) {
  const text = scaled(n);
  let draft;
  try { draft = m.importEventlineDsl(text, { parse, name: 'x' }).value; } catch (e) { rows.push({ n, error: e.message }); continue; }
  if (!draft) { rows.push({ n, error: m.importEventlineDsl(text, { parse, name: 'x' }).error.message.slice(0, 120) }); continue; }
  for (const topology of ['monolith', 'microservices']) {
    const doc = benchDocument(app, draft, topology);
    const v = m.project(doc);
    const enc = m.encodeDocument(doc);
    rows.push({ n, kB: +(text.length / 1024).toFixed(1), topology, nodes: v.nodes.length, edges: v.edges.length,
      parse_ms: time(() => parse(text)), import_ms: time(() => m.importEventlineDsl(text, { parse, name: 'x' })),
      project_ms: time(() => m.project(doc)), edit_ms: time(() => m.project(app.recordRequirement(doc, { name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 900 } }).value)),
      open_ms: time(() => m.decodeDocument(enc), 7) });
  }
}
console.log(JSON.stringify(rows, null, 1));
// The near-linear check (PERFORMANCE-STANDARDS.md): 50x should stay under 5 times 10x.
const at = (n, t) => rows.find((r) => r.n === n && r.topology === t);
for (const t of ['monolith', 'microservices']) {
  const [a, z] = [at(10, t), at(50, t)];
  if (a && z) console.log(`50x/10x ${t}: project ${(z.project_ms / a.project_ms).toFixed(1)}x, edit loop ${(z.edit_ms / a.edit_ms).toFixed(1)}x (target < 5x)`);
}
