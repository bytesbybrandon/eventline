import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
// Times one engine run, the report, the wireframe, the flows and the design page on the largest fixture (twitter-ui.dsl) and on 10x and 50x renamed copies of it.
// Run: node scripts/bench.js

const base = fs.readFileSync(new URL('../test/fixtures/twitter-ui.dsl', import.meta.url), 'utf8');
const KEYWORDS = /^(actor|system|readmodel|view|boundary|context|in|on|from|service|event|policy|reject|default|always|every|query|update|trigger|type|name|part|returns|one|page|list|async|ui|api)$/;

/**
 * n copies of twitter-ui.dsl with renamed actors, boundaries, commands, events, read models and screens, and one system block, so the model grows n times.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(n · text)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 3.0 measured; threshold <= 25
 * - Caching: none
 */
export function scaled(n) {
  let out = '';
  for (let i = 0; i < n; i++) out += base.replace(/\b([A-Z][A-Za-z]+|[a-z]+(?:-[a-z]+)+|[a-z]+[A-Z][A-Za-z]*)\b/g, (w) => (KEYWORDS.test(w) ? w : w + 'X' + i)).replace(/^system[\s\S]*?\n\}\n/m, i ? '' : (s) => s);
  return out;
}

/**
 * Median milliseconds of one call of f, over runs that each time a batch of calls, after one warm-up call.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(runs · batch · f + runs log runs)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 5.0 measured; threshold <= 25
 * - Caching: none
 */
export function time(f, runs = 15, batch = 1) {
  f();
  const ts = [];
  for (let r = 0; r < runs; r++) { const t = performance.now(); for (let b = 0; b < batch; b++) f(); ts.push((performance.now() - t) / batch); }
  ts.sort((a, b) => a - b);
  return ts[runs >> 1];
}

/**
 * Median and quartiles (nearest rank) of a list of numbers.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(n log n) in the list length
 * - Cyclomatic Complexity (CC): 2 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Caching: none
 */
export function spread(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length, mid = n >> 1;
  return { median: n % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2, q1: s[Math.floor((n - 1) / 4)], q3: s[Math.ceil((3 * (n - 1)) / 4)] };
}

/**
 * The 50x/10x ratio of one path over rounds, as the spread of the per-round ratios, as archline's bench takes it.
 * Each round times 10x then 50x back to back, so drift in machine speed hits both sides alike; 10x runs in batches five times larger.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(rounds · runs · batch · (5 · ten + fifty))
 * - Cyclomatic Complexity (CC): 5 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 5.0 measured; threshold <= 25
 * - Caching: none
 */
export function ratio(ten, fifty, rounds = 15, runs = 15, batch = 1) {
  const ratios = [];
  for (let r = 0; r < rounds; r++) { const t = time(ten, runs, 5 * batch); ratios.push(time(fifty, runs, batch) / t); }
  return spread(ratios);
}

/**
 * The near-linear verdict: PASS when the 50x/10x time ratio is at most 1.1 times the model's own growth.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the whole bench < 60 s)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Caching: none
 */
export function nearLinear(ratio, growth) {
  return ratio <= 1.1 * growth ? 'PASS' : 'MISS';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const req = createRequire(new URL('../package.json', import.meta.url));
  const { parse } = req('eventline-axi/parser');
  const { check } = req('eventline-axi');
  const { frontline, flowsOf } = await import(new URL('../src/index.js', import.meta.url));
  const { reportText } = await import(new URL('../src/report.js', import.meta.url));
  const { drawPage } = await import(new URL('../src/design.js', import.meta.url));
  const { wireframeHtml } = await import(new URL('../src/html.js', import.meta.url));
  // Each sample is a batch of calls that takes about 2 ms, so a fast call is not timed at the clock's resolution.
  const ms = (f) => +time(f, 15, Math.ceil(2 / Math.max(time(f, 3), 0.001))).toFixed(3);
  const rows = [];
  const paths = new Map(); // n -> the five calls, for the ratio
  for (const n of [1, 10, 25, 50]) {
    const text = scaled(n);
    const r = frontline(text, { parse, check });
    const args = { file: 'model.dsl', out: null, text, model: r.model, screens: r.screens, noScreen: r.noScreen, gaps: r.otherGaps, items: r.coverage, findings: r.findings };
    const f = { engine: () => frontline(text, { parse, check }), report: () => reportText(args), html: () => wireframeHtml(args), flows: () => flowsOf(r), design: () => drawPage(r) };
    paths.set(n, f);
    rows.push({ n, kB: +(text.length / 1024).toFixed(1), screens: r.screens.length, findings: r.findings.length,
      engine_ms: ms(f.engine), report_ms: ms(f.report), html_ms: ms(f.html), flows_ms: ms(f.flows), design_ms: ms(f.design), design_kB: +(drawPage(r).length / 1024).toFixed(1) });
  }
  console.log(JSON.stringify(rows, null, 1));
  // The near-linear check (PERFORMANCE-STANDARDS.md): the 50x/10x ratio is at most 1.1 times the model's growth in screens.
  const growth = rows[3].screens / rows[1].screens;
  console.log(`model growth 50x/10x: ${growth.toFixed(2)}x in screens; target <= ${(1.1 * growth).toFixed(2)}x`);
  for (const [k, batch] of [['engine', 1], ['report', 40], ['html', 4], ['flows', 40], ['design', 2]]) {
    const s = ratio(paths.get(10)[k], paths.get(50)[k], 15, 15, batch);
    console.log(`50x/10x ${k}, median of 15 rounds: ${s.median.toFixed(2)}x (IQR ${s.q1.toFixed(2)} to ${s.q3.toFixed(2)}) ${nearLinear(s.median, growth)}`);
  }
}
