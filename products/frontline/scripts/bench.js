import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
// Times one engine run, the report and the wireframe on the largest fixture (twitter-ui.dsl) and on 10x and 50x renamed copies of it.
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
  const { frontline } = await import(new URL('../src/index.js', import.meta.url));
  const { reportText } = await import(new URL('../src/report.js', import.meta.url));
  const { wireframeHtml } = await import(new URL('../src/html.js', import.meta.url));
  // Each sample is a batch of calls that takes about 2 ms, so a fast call is not timed at the clock's resolution.
  const ms = (f) => +time(f, 15, Math.ceil(2 / Math.max(time(f, 3), 0.001))).toFixed(3);
  const rows = [];
  for (const n of [1, 10, 25, 50]) {
    const text = scaled(n);
    const r = frontline(text, { parse, check });
    const args = { file: 'model.dsl', out: null, text, model: r.model, screens: r.screens, noScreen: r.noScreen, gaps: r.otherGaps, items: r.coverage, findings: r.findings };
    rows.push({ n, kB: +(text.length / 1024).toFixed(1), screens: r.screens.length, findings: r.findings.length,
      engine_ms: ms(() => frontline(text, { parse, check })), report_ms: ms(() => reportText(args)), html_ms: ms(() => wireframeHtml(args)) });
  }
  console.log(JSON.stringify(rows, null, 1));
  const [ten, fifty] = [rows[1], rows[3]];
  const growth = fifty.screens / ten.screens;
  for (const k of ['engine_ms', 'report_ms', 'html_ms']) console.log(`50x/10x ${k.slice(0, -3)}: ${(fifty[k] / ten[k]).toFixed(2)}x, model growth ${growth.toFixed(2)}x, ${nearLinear(fifty[k] / ten[k], growth)}`);
}
