'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { packageOf, tierOf, crap, joinMessages, attribute, parseArgs, fileOf, rowsOf, table, listFiles, report } = require('../scripts/measure');

const repo = path.join(__dirname, '..');
const eventline = packageOf(path.join(repo, 'products/eventline'));
const archline = packageOf(path.join(repo, 'products/archline'));

test('measure: each file is held to the tier its package gives it, and CRAP follows the formula', () => {
  assert.equal(tierOf('lib/parser.js', eventline.tiers), 'P0');
  assert.equal(tierOf('lib/commands/deps.js', eventline.tiers), 'P1');
  assert.equal(tierOf('lib/folder.js', eventline.tiers), 'P2');
  assert.equal(tierOf('scripts/bench.js', eventline.tiers), 'P2');
  assert.equal(tierOf('src/domain/graph.js', archline.tiers), 'P0');
  assert.equal(tierOf('src/adapters/eventline.js', archline.tiers), 'P1');
  assert.equal(tierOf('bin/archline.mjs', archline.tiers), 'P1');
  assert.equal(tierOf('scripts/bench.js', archline.tiers), 'P2');
  assert.equal(crap(8, 1), 8);
  assert.equal(crap(10, 0.5), 22.5);
});

test('measure: a package names its source type, default paths and allowed offenders', () => {
  assert.deepEqual([eventline.type, eventline.paths], ['commonjs', ['lib', 'scripts']]);
  assert.deepEqual([archline.type, archline.paths], ['module', ['src', 'bin', 'scripts']]);
  for (const [key, why] of Object.entries(archline.allow)) assert.match(why, /#\d+/, `${key} names no issue`);
});

test('measure: a function gets the complexity reported at its head, and a missing one is an error', () => {
  const range = { ruleId: 'measure/functions', line: 3, column: 1, message: JSON.stringify({ range: [10, 50], name: 'f' }) };
  const cc = { ruleId: 'complexity', line: 3, column: 1, message: "Function 'f' has a complexity of 4. Maximum allowed is 0." };
  assert.deepEqual(joinMessages('lib/x.js', [range, cc]), [{ file: 'lib/x.js', line: 3, name: 'f', start: 10, end: 50, cc: 4 }]);
  assert.throws(() => joinMessages('lib/x.js', [range]), /no complexity reported for f/);
});

test('measure: branch coverage counts the function and its own blocks, merged across processes', () => {
  const outer = { file: 'lib/x.js', start: 10, end: 100 };
  const inner = { file: 'lib/x.js', start: 40, end: 60 };
  const never = { file: 'lib/x.js', start: 110, end: 150 };
  const fn = (start, end, count, blocks = []) => ({ ranges: [{ startOffset: start, endOffset: end, count }, ...blocks] });
  const url = 'file:///x.js';
  // V8 starts a function before ESLint does; blocks with the parent's count are left out.
  const a = [{ url, functions: [fn(5, 100, 1, [{ startOffset: 20, endOffset: 30, count: 0 }, { startOffset: 70, endOffset: 80, count: 0 }]), fn(38, 60, 0), fn(105, 150, 0)] }];
  const b = [{ url, functions: [fn(5, 100, 1, [{ startOffset: 70, endOffset: 80, count: 0 }])] }];
  const cov = attribute([outer, inner, never], [a, b], (u) => (u === url ? 'lib/x.js' : null));
  assert.equal(cov.get(outer), 2 / 3); // its own range ran; 20..30 ran in b, where it was left out; 70..80 never ran
  assert.equal(cov.get(inner), 0);
  assert.equal(cov.get(never), 0);
});

test('measure: a function in a file no process loaded is 0% covered, not unmeasured (#294)', () => {
  const loaded = { file: 'lib/x.js', start: 10, end: 100 };
  const unloaded = { file: 'scripts/y.js', start: 10, end: 100 };
  const runs = [[{ url: 'file:///x.js', functions: [{ ranges: [{ startOffset: 5, endOffset: 100, count: 1 }] }] }]];
  const cov = attribute([loaded, unloaded], runs, (u) => (u === 'file:///x.js' ? 'lib/x.js' : null));
  assert.equal(cov.get(loaded), 1);
  assert.equal(cov.get(unloaded), 0);});

test('measure: the command line, the rows and the table', () => {
  assert.deepEqual(parseArgs(['products/eventline']), { pkg: 'products/eventline', paths: [], all: false, json: false, coverage: true, maxCc: null, maxCrap: null });
  assert.deepEqual(parseArgs(['products/eventline', 'lib/parser.js', '--max-cc', '30', '--max-crap', '25', '--all', '--json', '--no-coverage']), { pkg: 'products/eventline', paths: ['lib/parser.js'], all: true, json: true, coverage: false, maxCc: 30, maxCrap: 25 });
  assert.throws(() => parseArgs([]), /package/);
  assert.equal(fileOf('node:fs', eventline.root), null);
  assert.equal(fileOf(pathToFileURL(path.join(eventline.root, 'lib', 'parser.js')).href, eventline.root), 'lib/parser.js');
  assert.equal(fileOf('file:///elsewhere/x.js', eventline.root), null);
  const a = { file: 'lib/parser.js', line: 1, name: 'a', cc: 10 };
  const b = { file: 'scripts/x.js', line: 2, name: 'b', cc: 2 };
  const rows = rowsOf([a, b], new Map([[a, 0.5]]), eventline.tiers);
  assert.deepEqual(rows.map((r) => [r.name, r.cov, r.crap, r.over]), [['a', 50, 22.5, true], ['b', null, 2, false]]);
  const out = table(rows, rows.filter((r) => r.over));
  assert.match(out, /\| `a` \| `lib\/parser\.js:1` \| P0 \| 10 \| 50% \| 22\.5 \|/);
  assert.match(out, /2 functions, 1 over their tier's limits, highest CC 10\./);
  assert.ok(listFiles(archline.root, ['src']).includes('src/domain/graph.js'));
  const quiet = report(rows, parseArgs(['products/eventline']), {});
  assert.deepEqual([quiet.errors, quiet.code], [[], 0]);
  assert.match(quiet.out, /`a`/);
  assert.doesNotMatch(quiet.out, /`b`/);
  const strict = report(rows, parseArgs(['products/eventline', '--max-cc', '8', '--json', '--all']), {});
  assert.deepEqual(JSON.parse(strict.out).map((r) => r.name), ['a', 'b']);
  assert.deepEqual([strict.errors, strict.code], [['lib/parser.js:1 a has CC 10, over 8'], 1]);
});

test('measure: --max-crap fails above the ceiling unless the function is allowed, and says which allowances are stale', () => {
  const rows = rowsOf([
    { file: 'src/domain/graph.js', line: 5, name: 'applyDraft', cc: 45 },
    { file: 'src/domain/decider.js', line: 9, name: 'decide', cc: 31 },
    { file: 'src/domain/keys.js', line: 1, name: 'key', cc: 2 },
  ], new Map(), archline.tiers);
  const allow = { 'src/domain/graph.js applyDraft': 'split in #244', 'src/domain/keys.js key': 'stale, #1' };
  const r = report(rows, parseArgs(['products/archline', '--max-crap', '30']), allow);
  assert.deepEqual(r.errors, ['src/domain/decider.js:9 decide has CRAP 31, over 30']);
  assert.deepEqual(r.notes, ['src/domain/graph.js:5 applyDraft has CRAP 45, over 30, allowed: split in #244', 'src/domain/keys.js key is allowed but no longer over 30: remove it from the allow list']);
  assert.equal(r.code, 1);
  assert.equal(report(rows, parseArgs(['products/archline', '--max-crap', '45']), allow).code, 0);
});

test('measure: --max-crap compares the exact score, not the rounded one', () => {
  const decide = { file: 'src/domain/decider.js', line: 93, name: 'decide', cc: 30 };
  const rows = rowsOf([decide], new Map([[decide, 41 / 42]]), archline.tiers);
  assert.equal(rows[0].crap, 30); // shown rounded
  assert.deepEqual(report(rows, parseArgs(['products/archline', '--max-crap', '30']), {}).errors, ['src/domain/decider.js:93 decide has CRAP 30, over 30']);
});
