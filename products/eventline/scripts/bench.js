'use strict';

/* Measures the budgets in PERFORMANCE-STANDARDS.md: parse, check, the board, completion and format (P1) at 1x, 10x and 50x
 * the twitter example, the large fixture whole and one context of it (#072), plus the gzip size of each browser bundle against its limit. Prints a table; never fails.
 * Run: node scripts/bench.js
 * Or:  node scripts/bench.js --write <file>   writes the 50x model to <file> (the input of the P1 diagram timing)
 */
const fs = require('fs');
const path = require('path');
const { parse, check, render } = require('../lib');
const { format } = require('../lib/format');
const { measure } = require('./bundle-sizes');
const { suggest, namesAt } = require('../site/app/complete.js');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'examples/twitter-pure.dsl'), 'utf8');
// Copies drop the system block (only one is allowed) and rename events, commands and boundaries so they stay distinct.
// Annotation names (after @) stay as they are, so check sees known annotations rather than made-up ones (#171).
const body = src.replace(/^system[\s\S]*?^}\n?/m, '');
const shared = (i) => body.replace(/\b([a-z]+(?:-[a-z]+)+)\b/g, `$1-x${i}`).replace(/(?<!@)\b([a-z][A-Za-z]+)\(/g, `$1X${i}(`);
// Boundary and read model names are renamed as whole words everywhere: one scope defines each once (#51).
const parsedSrc = parse(src);
const boundaries = [...new Set([...parsedSrc.boundaries, ...parsedSrc.views].map((b) => b.name))];
const copy = (i) => boundaries.reduce((t, name) => t.replace(new RegExp(`\\b${name}\\b`, 'g'), `${name}X${i}`), shared(i));
const build = (n, c) => {
  let text = src;
  for (let i = 1; i < n; i++) text += `\n${c(i)}`;
  return text;
};

const out = process.argv.indexOf('--write');
if (out !== -1) {
  fs.writeFileSync(process.argv[out + 1], build(50, copy));
  process.exit(0);
}

function ms(fn, runs) {
  fn();
  const start = process.hrtime.bigint();
  for (let i = 0; i < runs; i++) fn();
  return (Number(process.hrtime.bigint() - start) / 1e6 / runs).toFixed(2);
}

// check and board columns include their own parse; the loop column is one parse, then check and board on that model.
// format (P1, < 300 ms at 50x) includes its two parses.
// complete is one suggestion on a last line that does not parse, with its names: the key a writer waits for.
const complete = (text) => suggest({ text, caret: text.length, names: () => namesAt({ text, caret: text.length, parse, last: null }) });
console.log('scale      bytes    parse ms  check ms  board ms  loop ms   format ms complete ms');
// The @link rows add one @link, which makes check build the diagram it names: the system context, then the board.
// 50x-shared keeps the boundary names shared across copies, the model where a system diagram once went quadratic (#120);
// each copy sits in its own context, because one scope defines a boundary once (#51).
const link = (to) => `\nuser -> linkProbe(id) @link(to="${to}")\n  -[default]-> [link-probed { id }]\n`;
for (const [n, label, extra, c] of [[1, '1x', '', copy], [10, '10x', '', copy], [50, '50x', '', copy], [50, '50x+@link', link('context'), copy], [50, '50x+@board', link('eventmodel'), copy], [50, '50x-shared', '', (i) => `context Copy${i} {\n${shared(i)}}\n`]]) {
  const text = build(n, c) + extra;
  const runs = n === 50 ? 1 : 5;
  const row = [label.padEnd(10), String(text.length).padEnd(8), ms(() => parse(text), runs).padEnd(9), ms(() => check(parse(text)), runs).padEnd(9), ms(() => render(parse(text), 'eventmodel'), runs).padEnd(9), ms(() => {
    const model = parse(text);
    check(model);
    render(model, 'eventmodel');
  }, runs).padEnd(9), ms(() => format(text), runs).padEnd(9), ms(() => complete(`${text}\nuser -> probe(id) in U`), runs)];
  console.log(row.join(' '));
}

// The large fixture of 20 contexts (#072): the whole board, then large-ctx, the board of its Stock context, each on its own parse.
const { largeText } = require('../test/fixtures/large-model');
const large = largeText();
for (const [label, opts] of [['large', {}], ['large-ctx', { context: 'Stock' }]]) {
  console.log([label.padEnd(10), String(large.length).padEnd(8), ms(() => parse(large), 5).padEnd(9), ''.padEnd(9), ms(() => render(parse(large), 'eventmodel', 'svg', 'light', opts), 5).padEnd(9)].join(' '));
}

// The bundles and their limits come from bundle-limits.json, measured as the tests and the CI report measure them.
for (const { file, gzip, limit } of measure()) console.log(`${file}: ${gzip} bytes gzip, limit ${limit}`);
