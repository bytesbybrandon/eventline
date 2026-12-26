'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const os = require('node:os');
const { packageOf, tierOf, crap, joinMessages, attribute, parseArgs, fileOf, rowsOf, table, listFiles, report, nameOf } = require('../scripts/measure');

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
  assert.equal(tierOf('bin/cli.mjs', archline.tiers), 'P1');
  assert.equal(tierOf('scripts/bench.js', archline.tiers), 'P2');
  assert.equal(crap(8, 1), 8);
  assert.equal(crap(10, 0.5), 22.5);
});

test('measure: a package names its source type, default paths and allowed offenders', () => {
  assert.deepEqual([eventline.type, eventline.paths], ['commonjs', ['lib', 'scripts', 'site/app/complete.js']]);
  assert.deepEqual([archline.type, archline.paths], ['module', ['src', 'bin', 'scripts']]);
  for (const [key, entry] of Object.entries(eventline.allow)) assert.match(entry.why, /^specs\/067 batch B\d+ \(/, `${key} names no batch of specs/067`);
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

test('measure: --max-crap fails above the ceiling unless the function is allowed up to its recorded value, and notes loose and stale entries', () => {
  const rows = rowsOf([
    { file: 'src/domain/graph.js', line: 5, name: 'applyDraft', cc: 45 },
    { file: 'src/domain/decider.js', line: 9, name: 'decide', cc: 31 },
    { file: 'src/domain/keys.js', line: 1, name: 'key', cc: 2 },
    { file: 'src/domain/plan.js', line: 3, name: 'plan', cc: 40 },
    { file: 'src/domain/wide.js', line: 7, name: 'wide', cc: 35 },
  ], new Map(), archline.tiers);
  const allow = {
    'src/domain/graph.js applyDraft': { crap: 45, why: 'split in #244' },
    'src/domain/keys.js key': { crap: 30, why: 'stale, #1' },
    'src/domain/plan.js plan': { crap: 39.9, why: 'split in #245' },
    'src/domain/wide.js wide': { crap: 50, why: 'split in #246' },
    'src/domain/gone.js gone': { crap: 31, why: 'deleted, #2' },
  };
  const r = report(rows, parseArgs(['products/archline', '--max-crap', '30']), allow);
  assert.deepEqual(r.errors, ['src/domain/decider.js:9 decide has CRAP 31, over 30', 'src/domain/plan.js:3 plan has CRAP 40, over its recorded 39.9']);
  assert.deepEqual(r.notes, [
    'src/domain/graph.js:5 applyDraft has CRAP 45, over 30, allowed: split in #244',
    'src/domain/wide.js:7 wide has CRAP 35, over 30, allowed: split in #246',
    'src/domain/wide.js:7 wide measured 35, recorded 50: lower the entry',
    'src/domain/keys.js:1 key is allowed but no longer over 30: remove it from the allow list',
    'src/domain/gone.js gone is allowed but matches no function: remove it from the allow list',
  ]);
  assert.equal(r.code, 1);
  assert.equal(report(rows, parseArgs(['products/archline', '--max-crap', '45']), { 'src/domain/plan.js plan': { crap: 40, why: '#245' } }).code, 0);
});

test('measure: --max-crap tier holds each function to its tier, at one decimal', () => {
  assert.equal(parseArgs(['products/eventline', '--max-crap', 'tier']).maxCrap, 'tier');
  assert.throws(() => parseArgs(['products/eventline', '--max-crap', 'tiers']), /--max-crap takes a number or tier/);
  const fn = (file, name, cc) => ({ file, line: 1, name, cc });
  const p0a = fn('lib/parser.js', 'ten', 10);
  const p0b = fn('lib/parser.js', 'nearly', 10);
  const p0c = fn('lib/parser.js', 'over', 10);
  const p1 = fn('lib/commands/x.js', 'cmd', 12);
  const p2 = fn('scripts/x.js', 'script', 20);
  // CRAP 10 + 100 (1 - c)^3: 10.03 shows as 10.0 and passes; 10.1 fails.
  const cov = new Map([[p0a, 1], [p0b, 1 - Math.cbrt(0.0003)], [p0c, 1 - Math.cbrt(0.001)], [p1, 1], [p2, 1]]);
  const args = parseArgs(['products/eventline', '--max-crap', 'tier']);
  const rows = rowsOf([p0a, p0b, p0c, p1, p2], cov, eventline.tiers);
  const r = report(rows, args, {});
  assert.deepEqual(r.errors, ['lib/parser.js:1 over has CRAP 10.1, over the P0 limit 10']);
  const allowed = report(rows, args, { 'lib/parser.js over': { crap: 10.1, why: 'specs/067 batch B4 (lib/parser.js)' }, 'lib/parser.js ten': { crap: 11, why: 'x' } });
  assert.deepEqual([allowed.errors, allowed.notes], [[], [
    'lib/parser.js:1 over has CRAP 10.1, over the P0 limit 10, allowed: specs/067 batch B4 (lib/parser.js)',
    'lib/parser.js:1 ten is allowed but no longer over the P0 limit 10: remove it from the allow list',
  ]]);
  // A recorded value compares at one decimal in numeric mode too.
  const exact = report(rowsOf([p0c], cov, eventline.tiers), parseArgs(['products/eventline', '--max-crap', '10']), { 'lib/parser.js over': { crap: 10.1, why: 'x' } });
  assert.deepEqual([exact.errors, exact.notes.length], [[], 1]);
});

test('measure: the allow list is checked when the package is read', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-allow-'));
  const read = (allow) => {
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ measure: { allow } }));
    return () => packageOf(dir);
  };
  try {
    assert.doesNotThrow(read({ 'lib/x.js f': { crap: 12, why: 'specs/067 batch B1 (lib/x.js)' } }));
    assert.throws(read([]), /allow must be an object/);
    assert.throws(read('x'), /allow must be an object/);
    for (const bad of [null, [], 'split later', { why: 'x' }, { crap: '12', why: 'x' }, { crap: 12 }, { crap: 12, why: '' }, { crap: Infinity, why: 'x' }]) {
      assert.throws(read({ 'lib/x.js f': bad }), /lib\/x\.js f: an allow entry must be \{ "crap": <number>, "why": <text> \}/, JSON.stringify(bad));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('measure: an anonymous function is named by its nearest named enclosing function, and a repeated name gets ordinals', () => {
  const decl = { type: 'FunctionDeclaration', id: { name: 'parseSteps' }, parent: { type: 'Program' } };
  const anonArrow = { type: 'ArrowFunctionExpression', parent: { type: 'CallExpression', parent: decl } };
  const inner = { type: 'ArrowFunctionExpression', parent: { type: 'CallExpression', parent: anonArrow } };
  const top = { type: 'ArrowFunctionExpression', parent: { type: 'CallExpression', parent: { type: 'Program' } } };
  assert.equal(nameOf(decl), 'parseSteps');
  assert.equal(nameOf(anonArrow), '(anonymous in parseSteps)');
  assert.equal(nameOf(inner), '(anonymous in parseSteps)');
  assert.equal(nameOf(top), '');
  const id = (name) => ({ type: 'Identifier', name });
  const fnIn = (parent) => ({ type: 'FunctionExpression', parent });
  assert.equal(nameOf(fnIn({ type: 'VariableDeclarator', id: id('v') })), 'v');
  assert.equal(nameOf(fnIn({ type: 'VariableDeclarator', id: { type: 'ObjectPattern' }, parent: decl })), '(anonymous in parseSteps)');
  assert.equal(nameOf(fnIn({ type: 'Property', key: id('p') })), 'p');
  assert.equal(nameOf(fnIn({ type: 'MethodDefinition', key: id('m') })), 'm');
  assert.equal(nameOf(fnIn({ type: 'Property', key: { type: 'Literal' }, parent: decl })), '(anonymous in parseSteps)');
  assert.equal(nameOf(fnIn({ type: 'AssignmentExpression', left: { type: 'MemberExpression', property: id('run') } })), 'run');
  assert.equal(nameOf(fnIn({ type: 'AssignmentExpression', left: id('x'), parent: decl })), '(anonymous in parseSteps)');
  const msg = (line, name) => [
    { ruleId: 'measure/functions', line, column: 1, message: JSON.stringify({ range: [line * 10, line * 10 + 5], name }) },
    { ruleId: 'complexity', line, column: 1, message: `Function has a complexity of 1. Maximum allowed is 0.` },
  ];
  const names = joinMessages('lib/x.js', [...msg(9, 'check'), ...msg(2, 'check'), ...msg(4, 'solo'), ...msg(5, ''), ...msg(6, '(anonymous in solo)'), ...msg(7, '(anonymous in solo)')]).map((f) => f.name);
  assert.deepEqual(names, ['check #2', 'check #1', 'solo', '(anonymous, line 5)', '(anonymous in solo) #1', '(anonymous in solo) #2']);
});

test('measure: --max-crap compares the exact score, not the rounded one', () => {
  const decide = { file: 'src/domain/decider.js', line: 93, name: 'decide', cc: 30 };
  const rows = rowsOf([decide], new Map([[decide, 41 / 42]]), archline.tiers);
  assert.equal(rows[0].crap, 30); // shown rounded
  assert.deepEqual(report(rows, parseArgs(['products/archline', '--max-crap', '30']), {}).errors, ['src/domain/decider.js:93 decide has CRAP 30, over 30']);
});
