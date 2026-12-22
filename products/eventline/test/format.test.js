'use strict';

/* The formatter (#30, specs/053-dsl-formatter): layout only, raw text untouched, never a changed model. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { spawnSync } = require('node:child_process');
const { parse, ParseError } = require('../lib');
const { format, FormatError } = require('../lib/format');
const { MODELS, BROKEN } = require('./fixtures/guarantee/models');

const root = path.join(__dirname, '..');
const shape = (m) => JSON.stringify({ ...m.toJSON(), declarations: m.declarations }, (k, v) => (k === 'line' || k === 'endLine' ? undefined : v));
const ok = (text) => { const r = format(text); assert.equal(r.error, null, r.error && r.error.message); return r.text; };

const MESSY = [
  '// billing',
  'context Billing {',
  '\tdescription: Invoices   ',
  '   Customer -> openInvoice(accountId: id)',
  '--[default]-->  [invoice-opened { accountId }]   ',
  '',
  '',
  '',
  '      readmodel Open(accountId: id) = [invoice-opened(accountId)] => { accountId }',
  '}',
  '',
].join('\r\n');

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const SOURCES = {
  ...Object.fromEntries(fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [`examples/${f}`, fs.readFileSync(path.join(root, 'examples', f), 'utf8')])),
  ...Object.fromEntries(walk(path.join(__dirname, 'fixtures')).filter((f) => f.endsWith('.dsl')).map((f) => [path.relative(root, f), fs.readFileSync(f, 'utf8')])),
  ...Object.fromEntries(Object.entries(MODELS).map(([k, v]) => [`guarantee ${k}`, v])),
  messy: MESSY,
};

test('every example, fixture and guarantee model formats to an equivalent model, with no FormatError, and formatting again changes nothing (SC-001)', () => {
  for (const [name, text] of Object.entries(SOURCES)) {
    const r = format(text);
    assert.equal(r.error, null, `${name}: ${r.error && r.error.message}`);
    assert.equal(shape(parse(r.text)), shape(parse(text)), `${name} changed meaning`);
    assert.equal(format(r.text).text, r.text, `${name} is not idempotent`);
  }
});

test('every non-blank line keeps its text apart from leading and trailing whitespace, in order, so every comment keeps its text and line partner (SC-002, FR-002)', () => {
  const content = (t) => t.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  for (const [name, text] of Object.entries(SOURCES)) assert.deepEqual(content(format(text).text), content(text), name);
});

test('a model that does not parse comes back unchanged with its ParseError (SC-001)', () => {
  for (const text of BROKEN) {
    const r = format(text);
    assert.ok(r.error instanceof ParseError, text);
    assert.equal(r.text, text);
  }
});

test('every shipped example is already formatted (FR-013)', () => {
  for (const f of fs.readdirSync(path.join(root, 'examples')).filter((x) => x.endsWith('.dsl'))) {
    const text = fs.readFileSync(path.join(root, 'examples', f), 'utf8');
    assert.equal(ok(text), text, `examples/${f} is not formatted: run node bin/eventline-axi format examples/${f} --write`);
  }
});

test('the messy model is laid out with two spaces, its further lines one level deeper and one blank line (US1)', () => {
  assert.equal(ok(MESSY), [
    '// billing',
    'context Billing {',
    '  description: Invoices',
    '  Customer -> openInvoice(accountId: id)',
    '    --[default]-->  [invoice-opened { accountId }]',
    '',
    '  readmodel Open(accountId: id) = [invoice-opened(accountId)] => { accountId }',
    '}',
    '',
  ].join('\n'));
});

test('raw text keeps every byte: extension blocks and annotation arguments that span lines (SC-006)', () => {
  for (const text of [
    'extension foo {  \n  a\n}\n',
    'event a { x } @acme.thing(\n  a\n  )\n',
    'event a { x } @acme.thing(  \n  a\n  )\n',
    'event a { x } @note(hello\n  world)\n',
    'event a { x } @note(hello   \n  world)\n',
    'event a { x } @ops(owner=a,\n slo=b\n c)\n',
  ]) assert.equal(ok(text), text, JSON.stringify(text));
  assert.equal(ok('  extension foo {  \n\t a  \n   }\n'), 'extension foo {  \n\t a  \n   }\n');
});

test('raw text ends at its closer: what follows an annotation\'s ")" counts as usual (FR-005 rule 4)', () => {
  const text = 'user -> go(id) @note(a,\n  b) --[default]--> [\n    x-done { id }\n  ]\n';
  assert.equal(ok(text), 'user -> go(id) @note(a,\n  b) --[default]--> [\n  x-done { id }\n]\n');
});

test('a scenario body is raw: its prose opens no bracket, its head sits one level under its command (SC-006)', () => {
  const text = 'user -> go(id)\n-[default]-> [x-done { id }]\nscenario "draft" {\n      Given a (draft\n\n\n   When it goes   \n}\nview V(id) = [x-done(id)] => { id }\n';
  assert.equal(ok(text), 'user -> go(id)\n  -[default]-> [x-done { id }]\n  scenario "draft" {\n      Given a (draft\n\n\n   When it goes   \n}\nview V(id) = [x-done(id)] => { id }\n');
});

test('block comments and multi-line strings are raw, and a comment\'s text never moves off its line (FR-006, FR-007)', () => {
  const text = 'user -> go(id) /* a\n      b  */ @note("x\n  y")\n  -[default]-> [x-done { id }] // done\n';
  assert.equal(ok(text), text);
  const inline = 'context A {\n/* x */ user -> go(id)\n-[default]-> [x-done { id }]\n}\n';
  assert.equal(ok(inline), 'context A {\n  /* x */ user -> go(id)\n    -[default]-> [x-done { id }]\n}\n');
});

test('a comment on its own line takes the level of the next code line (FR-005 rule 5)', () => {
  // (c) the next code line, skipping a raw line, and a comment between branches takes the branch level
  assert.equal(ok('user -> go(id)\n// why\n-[default]-> [x-done { id }]\n'), 'user -> go(id)\n  // why\n  -[default]-> [x-done { id }]\n');
  // (b) before a closer: the body's level, one deeper than the closer
  assert.equal(ok('context A {\nuser -> go(id)\n-[default]-> [x-done { id }]\n// last\n}\n'), 'context A {\n  user -> go(id)\n    -[default]-> [x-done { id }]\n  // last\n}\n');
  // (a) no code line after it: the innermost body's level, 0 at the top level
  assert.equal(ok('user -> go(id)\n  -[default]-> [x-done { id }]\n    // end\n'), 'user -> go(id)\n  -[default]-> [x-done { id }]\n// end\n');
  // (d) a line with code after a block comment is code, and a line of only comments is a comment
  assert.equal(ok('context A {\n      /* a */ // b\nuser -> go(id)\n-[default]-> [x-done { id }]\n}\n'), 'context A {\n  /* a */ // b\n  user -> go(id)\n    -[default]-> [x-done { id }]\n}\n');
  // (c) the next code line skips raw lines
  assert.equal(ok('user -> go(id)\n-[default]-> [x-done { id }]\n      // about the next\nextension foo {\n  a\n}\n'), 'user -> go(id)\n  -[default]-> [x-done { id }]\n// about the next\nextension foo {\n  a\n}\n');
});

test('a closing line sits at the level of the line that opened it, and brackets count net (FR-005 rules 1 and 4)', () => {
  const rl = fs.readFileSync(path.join(root, 'examples', 'rate-limiter.dsl'), 'utf8').split('\n');
  for (const l of rl.filter((x) => /^\s*\} @cache/.test(x))) assert.match(l, /^\} @cache/);
  const text = 'readmodel V(id) = [x-done(id), y-done(id)] => {\nid,\n    n: count(\n  x-done*(id)\n)\n} @cache(key="v")\n';
  assert.equal(ok(`user -> go(id)\n-[default]-> [x-done { id }]\n${text}`), 'user -> go(id)\n  -[default]-> [x-done { id }]\nreadmodel V(id) = [x-done(id), y-done(id)] => {\n  id,\n  n: count(\n    x-done*(id)\n  )\n} @cache(key="v")\n');
});

test('line endings, blank lines, empty models and comment-only models (FR-008, Edge Cases)', () => {
  assert.equal(ok('\n\n\nuser -> go(id)\r\n\r\n\r\n  -[default]-> [x-done { id }]\n\n\n'), 'user -> go(id)\n\n  -[default]-> [x-done { id }]\n');
  assert.equal(ok(''), '');
  assert.equal(ok('   \n\n'), '');
  assert.equal(ok('  // only   \n'), '// only\n');
});

test('a result that would change the model comes back unchanged with a FormatError, never thrown (FR-001, FR-003)', () => {
  const file = require.resolve('../lib/format');
  const parser = require.resolve('../lib/parser');
  const real = require('../lib/parser');
  let calls = 0;
  const load = Module._load;
  Module._load = function (request, parent, ...rest) {
    if (parent && parent.filename === file && request === './parser') return { ...real, parse: (t) => (++calls === 2 ? real.parse(`${t}\nactor Extra { auth: none }`) : real.parse(t)) };
    return load.call(this, request, parent, ...rest);
  };
  delete require.cache[file];
  try {
    const fresh = require('../lib/format');
    const text = 'user  ->  go(id)\n-[default]-> [x-done { id }]\n';
    const r = fresh.format(text);
    assert.equal(r.error.name, 'FormatError');
    assert.ok(r.error instanceof fresh.FormatError);
    assert.equal(r.text, text);
  } finally {
    Module._load = load;
    delete require.cache[file];
    require(parser);
  }
  assert.ok(new FormatError() instanceof Error);
});

/* The command (US2, contracts/cli.md). */
const bin = path.join(root, 'bin', 'eventline-axi');
const run = (cwd, ...args) => spawnSync(process.execPath, [bin, 'format', ...args], { encoding: 'utf8', cwd });
const MESSY_LF = MESSY.replace(/\r\n/g, '\n');
function tmp(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'el-format-'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
}
const read = (dir, name) => fs.readFileSync(path.join(dir, name), 'utf8');

test('format <file> prints the formatted model and writes nothing; --write rewrites and names it; --check fails until then (US2, SC-004)', () => {
  const dir = tmp({ 'm.dsl': MESSY_LF });
  const printed = run(dir, 'm.dsl');
  assert.equal(printed.status, 0);
  assert.equal(printed.stdout, format(MESSY_LF).text);
  assert.equal(read(dir, 'm.dsl'), MESSY_LF);
  const check = run(dir, 'm.dsl', '--check');
  assert.deepEqual([check.status, check.stdout, check.stderr], [1, 'm.dsl\n', '']);
  const write = run(dir, 'm.dsl', '--write');
  assert.deepEqual([write.status, write.stdout], [0, 'm.dsl\n']);
  assert.equal(read(dir, 'm.dsl'), format(MESSY_LF).text);
  assert.deepEqual(((r) => [r.status, r.stdout])(run(dir, 'm.dsl', '--check')), [0, '']);
  assert.deepEqual(((r) => [r.status, r.stdout])(run(dir, 'm.dsl', '--write')), [0, '']);
});

test('format <folder> prints each .dsl file under its name with one blank line between; --check and --write name the parts; sidecars are never touched (FR-009)', () => {
  const formatted = 'actor User { auth: session }\n';
  const dir = tmp({ 'a.dsl': formatted, 'b.dsl': 'User -> go(id)\n-[default]-> [x-done { id }]\n', 'b.arch': '  keep   me  \n', '.hidden.dsl': 'nope(' });
  const printed = run(dir, '.');
  assert.equal(printed.status, 0);
  assert.equal(printed.stdout, `// a.dsl\n${formatted}\n// b.dsl\nUser -> go(id)\n  -[default]-> [x-done { id }]\n`);
  assert.deepEqual(((r) => [r.status, r.stdout])(run(dir, '.', '--check')), [1, 'b.dsl\n']);
  assert.deepEqual(((r) => [r.status, r.stdout])(run(dir, '.', '--write')), [0, 'b.dsl\n']);
  assert.equal(read(dir, 'a.dsl'), formatted);
  assert.equal(read(dir, 'b.arch'), '  keep   me  \n');
  assert.deepEqual(((r) => [r.status, r.stdout])(run(dir, '.', '--check')), [0, '']);
});

test('errors go to stderr, exit 1 and write nothing: a part that does not parse, a joined model that does not, a missing target, both flags (FR-009)', () => {
  const broken = tmp({ 'a.dsl': 'actor  User { auth: session }\n', 'b.dsl': '\n\nuser -> go(\n' });
  for (const flags of [[], ['--write'], ['--check']]) {
    const r = run(broken, '.', ...flags);
    assert.deepEqual([r.status, r.stdout], [1, '']);
    assert.match(r.stderr, /^error: parse failed: b\.dsl: .*\(line 3\)/);
  }
  assert.equal(read(broken, 'a.dsl'), 'actor  User { auth: session }\n');
  // each part parses alone; joined, the second system is an error on line 2 of b.dsl
  const joined = tmp({ 'a.dsl': 'system A {\n  constraint: x\n}\n', 'b.dsl': '// two\n  system B {\n  constraint: y\n}\n' });
  const r = run(joined, '.', '--write');
  assert.deepEqual([r.status, r.stdout], [1, '']);
  assert.match(r.stderr, /^error: parse failed: b\.dsl: Only one system block is allowed.*\(line 2\)\n$/);
  assert.equal(read(joined, 'b.dsl'), '// two\n  system B {\n  constraint: y\n}\n');
  const missing = run(joined, 'nope.dsl');
  assert.deepEqual([missing.status, missing.stdout], [1, '']);
  assert.match(missing.stderr, /file not found/);
  assert.equal(run(joined, 'a.dsl', '--write', '--check').status, 1);
});

test('a quote, an annotation or a bracket inside a comment opens nothing (FR-005 rule 4)', () => {
  const text = 'user -> go(id) /* a " @x( [ */\n  -[default]-> [x-done { id }] // b " @y( {\nview V(id) = [x-done(id)] => { id }\n';
  assert.equal(ok(text), text);
});
