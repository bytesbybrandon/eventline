import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
// Measures the engine at 1x, 10x and 50x copies of twitter-pure (about 2.8, 26 and 136 kB), in both topologies.
// Run: node scripts/bench.js

/**
 * Median milliseconds of one call of f, over runs that each time a batch of calls, after one warm-up call.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(runs · batch · f + runs log runs)
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 15
 * - Branch Coverage: 100% measured (lcov, 3 of 3 branches); target >= 70%
 * - CRAP Score: 3.0 measured; threshold <= 25
 * - Caching: none
 */
export function time(f, runs = 15, batch = 1) {
  f();
  const ts = [];
  for (let r = 0; r < runs; r++) { const t = performance.now(); for (let b = 0; b < batch; b++) f(); ts.push((performance.now() - t) / batch); }
  return spread(ts).median;
}

/**
 * Median and quartiles (nearest rank) of a list of numbers.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(n log n) in the list length
 * - Cyclomatic Complexity (CC): 2 counted by hand; target <= 15
 * - Branch Coverage: 100% measured (lcov, 4 of 4 branches); target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Caching: none
 */
export function spread(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length, mid = n >> 1;
  return { median: n % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2, q1: s[Math.floor((n - 1) / 4)], q3: s[Math.ceil((3 * (n - 1)) / 4)] };
}

/**
 * The 50x/10x ratio of one path over rounds, as the spread of the per-round ratios.
 * Each round times 10x then 50x back to back, so drift in machine speed hits both sides alike; 10x runs in batches of 5 so its samples take about as long as one 50x call.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(rounds · runs · (5 · ten + fifty))
 * - Cyclomatic Complexity (CC): 2 counted by hand; target <= 15
 * - Branch Coverage: 100% measured (lcov, 2 of 2 branches); target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Caching: none
 */
export function ratio(ten, fifty, rounds = 15, runs = 15) {
  const ratios = [];
  for (let r = 0; r < rounds; r++) { const t = time(ten, runs, 5); ratios.push(time(fifty, runs) / t); }
  return spread(ratios);
}

/**
 * Size of an imported eventline draft: its commands, policy workers and automations, read models and events, the model
 * count spec 005 used, read from Dyad's draft (spec 009).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% measured (lcov, 1 of 1 branches); target >= 70%
 * - CRAP Score: 1.0 measured; threshold <= 25
 * - Caching: none
 */
export function draftSize(d) {
  return d.commands.length + d.nodes.filter((n) => n.role === 'worker' || n.role === 'automation').length + d.readModels.length + d.storeRefs.length;
}

/**
 * The near-linear verdict: PASS when the median 50x/10x ratio is at most 1.1 times the model's own growth.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 counted by hand; target <= 15
 * - Branch Coverage: 100% measured (lcov, 3 of 3 branches); target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Caching: none
 */
export function nearLinear(median, growth) {
  return median <= 1.1 * growth ? 'PASS' : 'MISS';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const AR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const req = createRequire(AR + '/package.json');
  const { parse } = req('eventline-axi');
  const m = await import(new URL('../src/index.js', import.meta.url));
  const { scaled, benchDocument, editLoop } = await import(new URL('../test/support/scaled.js', import.meta.url));
  const app = m.createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
  const ms = (f, runs) => +time(f, runs).toFixed(2);
  const rows = [];
  const paths = new Map(); // "n topology" -> the project and edit-loop calls, for the ratio
  const sizes = new Map(); // n -> draftSize, for the model growth
  for (const n of [1, 10, 50]) {
    const text = scaled(n);
    let draft;
    try { draft = m.importEventlineDsl(text, { parse, name: 'x' }).value; } catch (e) { rows.push({ n, error: e.message }); continue; }
    if (!draft) { rows.push({ n, error: m.importEventlineDsl(text, { parse, name: 'x' }).error.message.slice(0, 120) }); continue; }
    sizes.set(n, draftSize(draft.draft));
    for (const topology of ['monolith', 'microservices']) {
      const doc = benchDocument(app, draft, topology);
      const v = m.project(doc);
      const enc = m.encodeDocument(doc);
      const f = { project: () => m.project(doc), edit: () => editLoop(app, m.project, doc) };
      paths.set(n + ' ' + topology, f);
      rows.push({ n, kB: +(text.length / 1024).toFixed(1), topology, nodes: v.nodes.length, edges: v.edges.length,
        parse_ms: ms(() => parse(text)), import_ms: ms(() => m.importEventlineDsl(text, { parse, name: 'x' })),
        project_ms: ms(f.project), edit_ms: ms(f.edit), open_ms: ms(() => m.decodeDocument(enc, { parse }), 7) });
    }
  }
  console.log(JSON.stringify(rows, null, 1));
  // The near-linear check (PERFORMANCE-STANDARDS.md): the 50x/10x ratio is at most 1.1 times the model's own growth.
  const growth = sizes.get(50) / sizes.get(10);
  const fmt = (s) => `${s.median.toFixed(2)}x (IQR ${s.q1.toFixed(2)} to ${s.q3.toFixed(2)}) ${nearLinear(s.median, growth)}`;
  if (growth) console.log(`model growth 50x/10x: ${growth.toFixed(2)}x (draft commands, policy workers and automations, read models and events, ${sizes.get(10)} to ${sizes.get(50)}); target <= ${(1.1 * growth).toFixed(2)}x`);
  for (const t of ['monolith', 'microservices']) {
    const [a, z] = [paths.get('10 ' + t), paths.get('50 ' + t)];
    if (a && z) console.log(`50x/10x ${t}, median of 15 rounds: project ${fmt(ratio(a.project, z.project))}, edit loop ${fmt(ratio(a.edit, z.edit))}`);
  }
}
