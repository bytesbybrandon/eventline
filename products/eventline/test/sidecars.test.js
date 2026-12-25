'use strict';

// Sidecar files, --extension and a source map (#159).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const { parse, check } = require('../lib');
const { load } = require('../lib/folder');

const root = path.join(__dirname, '..');
const bin = path.join(root, 'bin', 'eventline-axi');
const cli = (args, cwd = root) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd });

const tmp = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'el-side-'));
  for (const [n, t] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true });
    fs.writeFileSync(path.join(dir, n), t);
  }
  return dir;
};

const GO = 'user -> go(id) @example.owner(team-a)\n  --[default]--> [x-done { id }]\n';
const SAVE = 'user -> save(id)\n  --[default]--> [x-saved { id }]\n';
const ext = (findings) => findings.filter((f) => f.tier === 'invariant');
const withSidecar = (parse) => defineExtension({ ...example, sidecar: parse === undefined ? undefined : { parse } });

/* ------------------------------------------------------------------ load() and sources -- */

test('load() without options returns overlays {} and a source map of the .dsl files', () => {
  const dir = tmp({ 'a.dsl': GO, 'b.dsl': '\n' + SAVE, 'a.example': 'owner save team-b\n' });
  const l = load(dir);
  assert.deepEqual(Object.keys(l).sort(), ['files', 'locate', 'model', 'overlays', 'sources', 'text']);
  assert.deepEqual(l.overlays, {});
  assert.deepEqual(l.files.map((f) => [f.name, f.start, f.end]), [['a.dsl', 1, 2], ['b.dsl', 3, 5]]);
  assert.deepEqual(l.sources.locate('model', 4, 5), { file: 'b.dsl', line: 2, endLine: 3 });
  assert.deepEqual(l.sources.locate('model', 2), { file: 'a.dsl', line: 2, endLine: 2 });
  assert.equal(l.sources.locate('a.example', 1), null, 'no sidecar is read without extensions');
  const one = load(path.join(tmp({ 'shop.dsl': GO }), 'shop.dsl'));
  assert.deepEqual(one.sources.locate('model', 1, 2), { file: 'shop.dsl', line: 1, endLine: 2 });
  assert.deepEqual(one.overlays, {});
});

/* ------------------------------------------------------------------ User Story 1 -- */

test('a single file, its block and its sidecar give one overlay, inline first, then blocks, then the sidecar', () => {
  const dir = tmp({ 'shop.dsl': GO + SAVE + 'extension example {\n  note from-block\n}\n', 'shop.example': 'owner save team-b\nnote from-sidecar\n' });
  const l = load(path.join(dir, 'shop.dsl'), { extensions: [example] });
  const o = l.overlays.example;
  assert.deepEqual(o.elements, { 'command:go': { owner: { team: 'team-a' } }, 'command:save': { owner: { team: 'team-b' } } });
  assert.deepEqual(o.statements.map((s) => [s.text, s.source]), [
    ['from-block', { file: 'shop.dsl', line: 6, endLine: 6 }],
    ['from-sidecar', { file: 'shop.example', line: 2, endLine: 2 }],
  ]);
  assert.deepEqual(l.sources.locate('shop.example', 1), { file: 'shop.example', line: 1, endLine: 1 });
});

test('a folder reads every *.<ns> file in name order, after the blocks, and ignores dot files and subfolders', () => {
  const dir = tmp({ 'orders.dsl': GO, 'payments.dsl': SAVE, 'b.example': 'note b\n', 'a.example': 'note a\n', '.hidden.example': 'garbage\n', 'sub/c.example': 'garbage\n', 'notes.txt': 'x' });
  const l = load(dir, { extensions: [example] });
  assert.deepEqual(l.overlays.example.statements.map((s) => [s.text, s.source.file]), [['a', 'a.example'], ['b', 'b.example']]);
  assert.deepEqual(ext(check(l.model, { extensions: [example] })), [], 'garbage files are not read');
});

test('a sidecar of a namespace that is not loaded is not read', () => {
  const other = defineExtension({ namespace: 'other', version: '1.0.0', requires: { eventline: '^1.22' }, sidecar: { parse: () => { throw new Error('read'); } } });
  const dir = tmp({ 'shop.dsl': SAVE, 'shop.example': 'garbage\n' });
  const l = load(path.join(dir, 'shop.dsl'), { extensions: [other] });
  assert.deepEqual(Object.keys(l.overlays), ['other']);
  assert.deepEqual(ext(check(l.model, { extensions: [other] })).map((f) => f.message), [], 'shop.example is not read and other has no sidecar');
});

test('sidecar names: no extension appends the namespace, a model is never its own sidecar, the dsl namespace has none', () => {
  const bare = tmp({ shop: SAVE, 'shop.example': 'note bare\n' });
  assert.deepEqual(load(path.join(bare, 'shop'), { extensions: [example] }).overlays.example.statements.map((s) => s.text), ['bare']);
  const dotted = tmp({ 'shop.v2.dsl': SAVE, 'shop.v2.example': 'note dotted\n', 'shop.example': 'note wrong\n' });
  assert.deepEqual(load(path.join(dotted, 'shop.v2.dsl'), { extensions: [example] }).overlays.example.statements.map((s) => s.text), ['dotted']);
  const self = tmp({ 'shop.example': SAVE });
  assert.deepEqual(load(path.join(self, 'shop.example'), { extensions: [example] }).overlays.example.statements, []);
  const dsl = defineExtension({ namespace: 'dsl', version: '1.0.0', requires: { eventline: '^1.22' }, sidecar: { parse: () => { throw new Error('read'); } } });
  const d = load(tmp({ 'a.dsl': SAVE, 'b.dsl': GO }), { extensions: [dsl] });
  assert.deepEqual(ext(check(d.model, { extensions: [dsl] })), []);
});

test('a sidecar is prepared like a folder part: \\r\\n becomes \\n and trailing blank lines are dropped; an empty sidecar is read', () => {
  let seen;
  const spy = withSidecar((text) => { seen = text; return []; });
  const dir = tmp({ 'shop.dsl': SAVE, 'shop.example': 'note a\r\nnote b\r\n\r\n\n' });
  const l = load(path.join(dir, 'shop.dsl'), { extensions: [spy] });
  assert.equal(seen, 'note a\nnote b\n');
  assert.deepEqual(l.sources.locate('shop.example', 2), { file: 'shop.example', line: 2, endLine: 2 });
  assert.equal(l.sources.locate('shop.example', 3), null, 'count is the lines of the prepared text');
  seen = undefined;
  load(path.join(tmp({ 'shop.dsl': SAVE, 'shop.example': '' }), 'shop.dsl'), { extensions: [spy] });
  assert.equal(seen, '\n');
});

test('load() drops carrier findings and throws the registry error', () => {
  const l = load(path.join(tmp({ 'shop.dsl': SAVE, 'shop.example': 'own save\n' }), 'shop.dsl'), { extensions: [example] });
  assert.equal(l.findings, undefined);
  const needs = defineExtension({ namespace: 'needs', version: '1.0.0', requires: { eventline: '^1.22', arch: '^1' } });
  assert.throws(() => load(path.join(tmp({ 'shop.dsl': SAVE }), 'shop.dsl'), { extensions: [needs] }), (e) => e.name === 'KernelError' && /requires arch \^1, and arch is not loaded/.test(e.message));
});

/* ------------------------------------------------------------------ User Story 2 -- */

test('sidecar findings name the sidecar and its own line, with no joined line or subject', () => {
  const dir = tmp({ 'shop.dsl': SAVE, 'shop.example': 'note fine\n\n\nown save\nowner nope team-a\n' });
  const l = load(path.join(dir, 'shop.dsl'), { extensions: [example] });
  const f = ext(check(l.model, { extensions: [example] }));
  assert.deepEqual(f.map(({ rule, namespace, line, endLine, subject, source }) => ({ rule, namespace, line, endLine, subject, source })), [
    { rule: 'parse', namespace: 'example', line: null, endLine: null, subject: null, source: { file: 'shop.example', line: 4, endLine: 4 } },
    { rule: f[1].rule, namespace: 'kernel', line: null, endLine: null, subject: null, source: { file: 'shop.example', line: 5, endLine: 5 } },
  ]);
  assert.equal(f[0].message, 'Expected "owner <element> <team>" or "note <text>"');
});

test('a sidecar parser that is missing, returns no list or throws is one error at line 1, and the others are still read', () => {
  const none = defineExtension({ ...example, namespace: 'none', sidecar: undefined, annotations: {}, rules: [], profiles: {} });
  const notList = defineExtension({ ...example, namespace: 'notlist', sidecar: { parse: () => 'x' }, annotations: {}, rules: [], profiles: {} });
  const throws = defineExtension({ ...example, namespace: 'throws', sidecar: { parse: (t, ctx) => { ctx.report({ message: 'lost', line: 1 }); throw new Error('boom'); } }, annotations: {}, rules: [], profiles: {} });
  const all = [none, notList, throws, example];
  const dir = tmp({ 'shop.dsl': SAVE + 'extension example {\n  note block\n}\n', 'shop.none': 'x\n', 'shop.notlist': 'x\n', 'shop.throws': 'x\n', 'shop.example': 'note side\n' });
  const l = load(path.join(dir, 'shop.dsl'), { extensions: all });
  const at1 = (file) => ({ file, line: 1, endLine: 1 });
  assert.deepEqual(ext(check(l.model, { extensions: all })).map(({ rule, namespace, tier, message, line, source }) => ({ rule, namespace, tier, message, line, source })), [
    { rule: 'carrier-unsupported', namespace: 'kernel', tier: 'invariant', message: 'Extension none has no sidecar parser', line: null, source: at1('shop.none') },
    { rule: 'carrier-unsupported', namespace: 'kernel', tier: 'invariant', message: 'The sidecar parser of notlist must return a list', line: null, source: at1('shop.notlist') },
    { rule: 'parse', namespace: 'throws', tier: 'invariant', message: 'boom', line: null, source: at1('shop.throws') },
  ]);
  assert.deepEqual(l.overlays.example.statements.map((s) => s.text), ['block', 'side']);
});

test('fact-twice names both places in their own files; its line is joined in a .dsl file and null in a sidecar', () => {
  const dir = tmp({ 'a.dsl': SAVE, 'b.dsl': '\n' + GO + 'extension example {\n  owner save team-c\n}\n', 'x.example': 'owner go team-b\n' });
  const l = load(dir, { extensions: [example] });
  const f = ext(check(l.model, { extensions: [example] })).filter((x) => x.rule === 'fact-twice');
  assert.deepEqual(f.map(({ severity, namespace, tier, message, line, source }) => ({ severity, namespace, tier, message, line, source })), [
    { severity: 'error', namespace: 'kernel', tier: 'invariant', message: 'owner on command:go is written twice, at b.dsl:2 and x.example:1', line: null, source: { file: 'x.example', line: 1, endLine: 1 } },
  ]);
  // the block in the second file repeats nothing, so add an inline owner on save and check the block's joined line
  const dir2 = tmp({ 'a.dsl': SAVE.replace('save(id)', 'save(id) @example.owner(team-a)'), 'b.dsl': '\n' + GO + 'extension example {\n  owner save team-c\n}\n' });
  const l2 = load(dir2, { extensions: [example] });
  const g = ext(check(l2.model, { extensions: [example] })).find((x) => x.rule === 'fact-twice');
  assert.equal(g.message, 'owner on command:save is written twice, at a.dsl:1 and b.dsl:5');
  assert.deepEqual([g.line, g.source], [7, { file: 'b.dsl', line: 5, endLine: 5 }]);
  assert.deepEqual(l2.overlays.example.elements['command:save'], { owner: { team: 'team-a' } });
});

test('a parse()d model reads no sidecar and reports no fact-twice; a namespace check() gets that load() did not has no sidecars', () => {
  const dir = tmp({ 'shop.dsl': SAVE.replace('save(id)', 'save(id) @example.owner(team-a)'), 'shop.example': 'owner save team-b\nown\n' });
  const loaded = load(path.join(dir, 'shop.dsl'), { extensions: [example] });
  assert.deepEqual(ext(check(loaded.model, { extensions: [example] })).map((f) => f.rule).sort(), ['fact-twice', 'parse']);
  assert.deepEqual(ext(check(parse(loaded.text), { extensions: [example] })), []);
  const plain = load(path.join(dir, 'shop.dsl'));
  assert.deepEqual(ext(check(plain.model, { extensions: [example] })), []);
});

/* ------------------------------------------------------------------ User Story 3: --extension -- */

const EXT = 'shop.example';
const repro = () => tmp({ 'a.dsl': 'user -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]\n', 'b.dsl': '\nview Cart(cartId) = [item-added*(cartId)]\n  => { cartId, sku, zz }\n' });

test('--extension loads a module by package name and by path, repeatably', () => {
  const dir = tmp({ 'shop.dsl': SAVE, [EXT]: 'own save\n' });
  const byName = cli(['validate', path.join(dir, 'shop.dsl'), '--extension', '@productline/kernel/example']);
  assert.equal(byName.status, 1);
  assert.match(byName.stdout, /error,example\.parse,"Expected \\"owner <element> <team>\\" or \\"note <text>\\"","shop\.example:1"\n/);
  const mod = tmp({ 'ext/arch.js': `module.exports = require(${JSON.stringify(require.resolve('@productline/kernel/example'))});\n`, 'ext/other.js': `const { defineExtension } = require(${JSON.stringify(require.resolve('@productline/kernel'))});\nmodule.exports = { default: defineExtension({ namespace: 'other', version: '1.0.0', requires: { eventline: '^1.22' } }) };\n` });
  const byPath = cli(['validate', path.join(dir, 'shop.dsl'), '--extension', './ext/arch.js', '--extension', './ext/other.js', '-f', 'json'], mod);
  assert.equal(byPath.status, 1, byPath.stderr); // -f json exits 1 on the same error as the text output (#177)
  assert.deepEqual(JSON.parse(byPath.stdout).filter((f) => f.tier === 'invariant').map((f) => f.source), [{ file: 'shop.example', line: 1, endLine: 1 }]);
});

test('--extension errors go to stderr with exit 1', () => {
  const dir = tmp({ 'shop.dsl': SAVE, 'bad/throws.js': "throw new Error('boom');\n", 'bad/number.js': 'module.exports = 42;\n', 'bad/needs.js': `const { defineExtension } = require(${JSON.stringify(require.resolve('@productline/kernel'))});\nmodule.exports = defineExtension({ namespace: 'needs', version: '1.0.0', requires: { eventline: '^1.22', arch: '^1' } });\n` });
  const cases = [
    ['./nope.js', 'error: Cannot load extension ./nope.js: module not found'],
    ['./bad/throws.js', 'error: Cannot load extension ./bad/throws.js: boom'],
    ['./bad/number.js', 'error: ./bad/number.js does not export an extension definition'],
    ['./bad/needs.js', 'error: Extension needs requires arch ^1, and arch is not loaded'],
  ];
  for (const [mod, message] of cases) for (const args of [['validate', 'shop.dsl'], ['actors', 'shop.dsl'], ['diagram', 'eventmodel', 'shop.dsl']]) {
    const r = cli([...args, '--extension', mod], dir);
    assert.equal(r.status, 1, `${mod} ${args[0]}`);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr.trim(), message);
  }
});

test('every model command takes --extension and prints as without it', () => {
  const file = path.join(root, 'examples', 'twitter-pure.dsl');
  const runs = [[file], ['parse', file], ['actors', file], ['commands', file], ['events', file], ['readmodels', file], ['boundaries', file], ['policies', file], ['triggers', file], ['scenarios', file], ['deps', file, 'tweet-posted'], ['diagram', 'eventmodel', file]];
  for (const args of runs) {
    const plain = cli(args);
    const loaded = cli([...args, '--extension', '@productline/kernel/example']);
    assert.equal(loaded.status, plain.status, args.join(' '));
    assert.equal(loaded.stdout, plain.stdout, args.join(' '));
  }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'el-diagrams-'));
  assert.equal(cli(['diagrams', file, '-o', out, '--extension', '@productline/kernel/example']).status, 0);
});

/* ------------------------------------------------------------------ User Story 4: source -- */

test('every validate finding has source in its file; line, endLine, subject and file keep today\'s values', () => {
  const r = cli(['validate', repro(), '-p', 'eventmodeling', '-f', 'json']);
  const all = JSON.parse(r.stdout);
  assert.ok(all.every((f) => 'source' in f));
  const f = all.find((i) => i.rule === 'unsourced-view-field');
  assert.deepEqual([f.file, f.line, f.endLine, f.subject, f.source], ['b.dsl', 2, 5, { kind: 'view', name: 'Cart', line: 4, endLine: 5 }, { file: 'b.dsl', line: 2, endLine: 3 }]);
  assert.equal(all.find((i) => i.rule === 'boundaries').source, null);
});

test('a single file gets source naming it; a finding inside a block names the .dsl file', () => {
  const dir = tmp({ 'shop.dsl': SAVE + 'extension example {\n  own save\n}\n' });
  const all = JSON.parse(cli(['validate', path.join(dir, 'shop.dsl'), '-f', 'json', '--extension', '@productline/kernel/example']).stdout);
  const cmd = all.find((i) => i.rule === 'command-inputs');
  assert.deepEqual([cmd.line, cmd.source], [1, { file: 'shop.dsl', line: 1, endLine: 2 }]);
  assert.equal(cmd.file, undefined, 'no file field on a single file, as today');
  assert.deepEqual(all.find((i) => i.rule === 'parse').source, { file: 'shop.dsl', line: 4, endLine: 4 });
});

test('text output prints file:line when more than one file was read, and plain lines otherwise', () => {
  const dir = tmp({ 'shop.dsl': SAVE, [EXT]: 'own save\n' });
  const plain = cli(['validate', path.join(dir, 'shop.dsl')]).stdout;
  assert.match(plain, /command-inputs,.*,1\n/);
  const both = cli(['validate', path.join(dir, 'shop.dsl'), '--extension', '@productline/kernel/example']).stdout;
  assert.match(both, /command-inputs,.*,"shop\.dsl:1"\n/);
  assert.match(both, /error,example\.parse,.*,"shop\.example:1"\n/);
});

/* ------------------------------------------------------------------ User Story 5: eventline-axi/node -- */

test('eventline-axi/node exports load and the pure entry does not', () => {
  const node = require('eventline-axi/node');
  assert.deepEqual(Object.keys(node), ['load']);
  assert.equal(node.load, load);
  assert.equal(require('eventline-axi').load, undefined);
  assert.equal(require('../package.json').exports['./node'], './lib/node.js');
});
