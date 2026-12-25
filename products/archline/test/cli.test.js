// Spec 013: archline-axi, the agent-ergonomic CLI. Each test names the requirement it checks (plan.md, Requirement to test map).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES, decodeDocument, project } from '../src/index.js';
import * as engine from '../src/index.js';
import { createRequire } from 'node:module';

const root = fileURLToPath(new URL('..', import.meta.url));
const bin = path.join(root, 'bin', 'archline-axi.mjs');
const fixtures = path.join(root, 'test', 'fixtures', 'cli');
const goldens = path.join(fixtures, 'golden');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const { parse } = createRequire(import.meta.url)('eventline-axi/parser');

const run = (args, { cwd = fixtures, nodeArgs = [] } = {}) => spawnSync(process.execPath, [...nodeArgs, bin, ...args], { cwd, encoding: 'utf8' });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'archline-axi-'));
// A folder with the billing model and, when given, a sidecar text.
function folderWith(arch, name = 'billing') {
  const dir = tmp();
  fs.copyFileSync(path.join(fixtures, 'billing.dsl'), path.join(dir, `${name}.dsl`));
  if (arch !== undefined) fs.writeFileSync(path.join(dir, `${name}.arch`), arch);
  return dir;
}
const ok = (r) => { assert.equal(r.status, 0, r.stderr); return r.stdout; };
const failed = (r, status, stderr) => {
  assert.equal(r.status, status, `exit ${r.status}: ${r.stderr}`);
  assert.equal(r.stdout, '');
  if (stderr instanceof RegExp) assert.match(r.stderr, stderr); else assert.equal(r.stderr, stderr);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
};
// SC-001: the walkthrough's outputs, recorded from the real run with UPDATE_GOLDENS=1.
function golden(name, text) {
  const file = path.join(goldens, `${name}.txt`);
  if (process.env.UPDATE_GOLDENS) { fs.mkdirSync(goldens, { recursive: true }); fs.writeFileSync(file, text); }
  assert.equal(text, fs.readFileSync(file, 'utf8'), name);
}

test('FR-001 to FR-003: one package, archline-axi 0.1.1, publishable (roadmap A3), with the CLI and the library', () => {
  assert.equal(pkg.name, 'archline-axi');
  assert.equal(pkg.version, '0.1.1');
  assert.equal(pkg.private, undefined);
  assert.equal(pkg.main, 'src/index.js');
  assert.equal(pkg.exports['.'], './src/index.js');
  assert.deepEqual(pkg.bin, { 'archline-axi': 'bin/archline-axi.mjs' });
  assert.equal(fs.existsSync(path.join(root, 'bin', 'archline.mjs')), false);
});

test('FR-005: fileDocumentStore is gone with the old CLI', () => {
  assert.equal('fileDocumentStore' in engine, false);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'test', 'ports.test.js'), 'utf8'), /AC8/);
});

test('SC-001: the walkthrough without a sidecar', () => {
  const dir = folderWith();
  golden('home-default', ok(run(['billing.dsl'], { cwd: dir })));
  golden('draft', ok(run(['draft', 'billing.dsl'], { cwd: dir })));
  golden('draft-request-response', ok(run(['draft', 'billing.dsl', '--mode', 'request-response'], { cwd: dir })));
  golden('check-default', ok(run(['check', 'billing.dsl'], { cwd: dir })));
  golden('graph-default', ok(run(['graph', 'billing.dsl'], { cwd: dir })));
  golden('metrics-default', ok(run(['metrics', 'billing.dsl'], { cwd: dir })));
});

test('SC-001: the walkthrough with billing.arch', () => {
  golden('home', ok(run(['billing.dsl'])));
  golden('check', ok(run(['check', 'billing.dsl'])));
  golden('check-text', ok(run(['check', 'billing.dsl', '-f', 'text'])));
  golden('graph', ok(run(['graph', 'billing.dsl'])));
  golden('metrics', ok(run(['metrics', 'billing.dsl'])));
  golden('metrics-text', ok(run(['metrics', 'billing.dsl', '-f', 'text'])));
  golden('rules', ok(run(['rules'])));
  golden('export', ok(run(['export', 'billing.dsl'])));
  golden('list', ok(run([])));
});

test('SC-002 and FR-007: --version and -v print the version and resolve nothing but the entry', () => {
  const hooks = "data:text/javascript,import{registerHooks}from'node:module';registerHooks({resolve(s,c,n){const r=n(s,c);process.stderr.write('RESOLVED '+r.url+'\\n');return r}})";
  for (const flag of ['--version', '-v']) {
    const r = run([flag], { nodeArgs: ['--import', hooks] });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, `${pkg.version}\n`);
    const resolved = [...r.stderr.matchAll(/^RESOLVED (.+)$/gm)].map((m) => m[1]);
    assert.ok(resolved.some((u) => u.endsWith('/bin/archline-axi.mjs')), resolved.join('\n'));
    assert.deepEqual(resolved.filter((u) => /\/src\/|eventline-axi|kernel|cli\.mjs|output\.mjs/.test(u)), []);
  }
});

test('FR-008: --help, -h and help list the commands; help draft lists its flags', () => {
  for (const args of [['--help'], ['-h'], ['help']]) {
    const out = ok(run(args));
    for (const c of ['draft', 'check', 'graph', 'metrics', 'rules', 'export']) assert.match(out, new RegExp(`\\b${c}\\b`), c);
  }
  assert.match(ok(run(['help', 'draft'])), /--mode <eda\|request-response>/);
  assert.match(ok(run(['check', '-h'])), /-f, --format <toon\|json\|text>/);
  failed(run(['help', 'nope']), 2, /^error: unknown command 'nope'\n/);
});

test('FR-006: an unknown format exits 2 listing the three', () => {
  failed(run(['graph', 'billing.dsl', '-f', 'yaml']), 2, "error: unknown format 'yaml'\nhelp[1]:\n  - \"Use -f toon, -f json or -f text\"\n");
});

test('FR-009: the command line is checked before the model is read', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'broken.dsl'), 'context X {\n  oops ((\n}\n');
  failed(run(['check', 'broken.dsl', '--bogus'], { cwd: dir }), 2, /^error: unknown option '--bogus'\n/);
});

test('FR-010: every bad invocation exits 2 with what was wrong and the valid values', () => {
  const flags = 'help[1]:\n  - "Valid flags for check: -f, --format <toon|json|text>; -h, --help"\n';
  failed(run(['check', 'billing.dsl', '--bogus']), 2, `error: unknown option '--bogus'\n${flags}`);
  failed(run(['check', 'billing.dsl', '--mode', 'eda']), 2, `error: unknown option '--mode'\n${flags}`);
  failed(run(['check', 'billing.dsl', '-f']), 2, `error: option '-f, --format <value>' needs a value\n${flags}`);
  failed(run(['check', 'billing.dsl', '--help=1']), 2, `error: option '-h, --help' takes no value\n${flags}`);
  failed(run(['check']), 2, 'error: check needs a model\nhelp[1]:\n  - "Usage: archline-axi check <model>"\n');
  failed(run(['graph', 'billing.dsl', 'other.dsl']), 2, "error: unexpected argument 'other.dsl'\nhelp[1]:\n  - \"Usage: archline-axi graph <model>\"\n");
  failed(run(['rules', 'billing.dsl']), 2, "error: unexpected argument 'billing.dsl'\nhelp[1]:\n  - \"Usage: archline-axi rules\"\n");
  failed(run(['draft', 'billing.dsl', '--mode', 'rpc']), 2, "error: unknown mode 'rpc'\nhelp[1]:\n  - Use --mode eda or --mode request-response\n");
});

test('FR-010: an -o that would overwrite an input is refused', () => {
  const refused = (args, cwd, what) => failed(run(args, { cwd }), 2, new RegExp(`^error: -o ${what.replace('.', '\\.')} would overwrite `));
  refused(['export', 'billing.dsl', '-o', 'billing.dsl'], fixtures, 'billing.dsl');
  refused(['export', 'billing.dsl', '-o', 'billing.arch'], fixtures, 'billing.arch');
  const dir = folderWith('arch 1\n');
  refused(['export', '.', '-o', 'billing.dsl'], dir, 'billing.dsl');
  refused(['export', '.', '-o', './billing.arch'], dir, './billing.arch');
});

test('FR-011: a command, a path or an unknown command', () => {
  const dir = folderWith();
  fs.mkdirSync(path.join(dir, 'shop'));
  fs.copyFileSync(path.join(dir, 'billing.dsl'), path.join(dir, 'shop', 'billing.dsl'));
  assert.match(ok(run(['check', 'billing.dsl'], { cwd: dir })), /^check: 0 finding/);
  assert.match(ok(run(['shop'], { cwd: dir })), /^description: /); // an existing path with no .dsl
  failed(run(['./nope'], { cwd: dir }), 74, 'error: cannot read ./nope: ENOENT\n'); // a separator makes it a path
  failed(run(['nope.dsl'], { cwd: dir }), 74, 'error: cannot read nope.dsl: ENOENT\n');
  failed(run(['grpah'], { cwd: dir }), 2, "error: unknown command 'grpah'\nhelp[1]:\n  - \"Commands: draft, check, graph, metrics, rules, export, help\"\n");
});

test('FR-012: every error maps to its exit code and message', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'broken.dsl'), 'context X {\n  oops ((\n}\n');
  failed(run(['broken.dsl'], { cwd: dir }), 1, /^error: parse failed: Unexpected "oops"\..*\(line 2\)\n$/);
  const none = tmp();
  failed(run(['graph', none]), 1, `error: No .dsl files in ${none}\n`);
  fs.writeFileSync(path.join(dir, 'ann.dsl'), 'actor U { auth: session }\ncontext A {\n  readmodel R(x: id) = [done(x)] => { s: text } @arch.cache(nosuch)\n  U -> doIt(x: id)\n    --[default]--> [done { x }]\n}\n');
  failed(run(['ann.dsl'], { cwd: dir }), 1, /^error: Write @arch\.cache/);
  const bad = folderWith('arch 1\nstyle eda nosuch monolith\n');
  failed(run(['graph', 'billing.dsl'], { cwd: bad }), 1, /^error: line 2: "nosuch" is not a style value\. .*\nhelp\[1\]:\n {2}- Run `archline-axi check billing\.dsl` to see every finding\n$/);
  const two = folderWith('arch 1\n');
  fs.writeFileSync(path.join(two, 'ops.arch'), 'arch 1\n');
  failed(run(['.'], { cwd: two }), 1, 'error: . has 2 .arch files (billing.arch, ops.arch); keep one\n');
  const ro = path.join(tmp(), 'missing-folder', 'out.json');
  failed(run(['export', 'billing.dsl', '-o', ro]), 74, `error: cannot write ${ro}: ENOENT\n`);
  const sideErr = "data:text/javascript,import fs from 'node:fs';const r=fs.readFileSync;fs.readFileSync=(p,...a)=>{if(String(p).endsWith('.arch')){const e=new Error('nope');e.code='ERR_NOPE';throw e}return r(p,...a)}";
  failed(run(['billing.dsl'], { nodeArgs: ['--import', sideErr] }), 70, 'error: archline hit an unexpected error: nope\n');
  // decodeDocument refusing a document the gate passed is a bug in archline, not the user's input.
  const refuse = "data:text/javascript,import{registerHooks}from'node:module';registerHooks({load(u,c,n){const r=n(u,c);if(u.endsWith('/src/adapters/document-codec.js'))r.source=String(r.source).replace('export function decodeDocument(','export function decodeDocument(){return{ok:false,error:{message:\\'refused\\'}}}\\nfunction original(');return r}})";
  failed(run(['graph', 'billing.dsl'], { nodeArgs: ['--import', refuse] }), 70, 'error: archline hit an unexpected error: refused\n');
  const writeErr = "data:text/javascript,import fs from 'node:fs';fs.writeFileSync=()=>{const e=new Error('odd');e.code='ERR_ODD';throw e}";
  failed(run(['export', 'billing.dsl', '-o', path.join(tmp(), 'x.json')], { nodeArgs: ['--import', writeErr] }), 70, 'error: archline hit an unexpected error: odd\n');
  const boom = 'data:text/javascript,process.stdout.write=()=>{throw new TypeError("boom")}';
  failed(run(['rules'], { nodeArgs: ['--import', boom] }), 70, 'error: archline hit an unexpected error: boom\n');
});

test('FR-016 and FR-017: the home view of text with an error, and its JSON', () => {
  const dir = folderWith('arch 1\nstyle eda nosuch monolith\n');
  const out = ok(run(['billing.dsl'], { cwd: dir }));
  assert.match(out, /^style: eda event-sourced monolith$/m);
  assert.match(out, /counts:\n {2}nodes: null\n {2}edges: null\n {2}errors: 1\n/);
  assert.match(out, /next_step\[1\]:\n {2}- Run `archline-axi check billing\.dsl` to see the 1 finding\(s\)\n$/);
  const failing = JSON.parse(ok(run(['billing.dsl', '-f', 'json'], { cwd: dir })));
  assert.deepEqual(failing.counts, { nodes: null, edges: null, errors: 1, warnings: 0, infos: 0 });
  assert.equal(failing.findings[0].rule, 'parse');
  const passing = JSON.parse(ok(run(['billing.dsl', '-f', 'json'])));
  assert.deepEqual(Object.keys(passing), ['model', 'arch', 'style', 'counts', 'findings']);
  assert.equal(passing.arch, 'billing.arch');
  assert.equal(typeof passing.counts.nodes, 'number');
  assert.equal(ok(run(['billing.dsl', '-f', 'text'])), ok(run(['billing.dsl'])));
});

test('FR-018: draft prints the text, or { arch } in JSON', () => {
  assert.deepEqual(JSON.parse(ok(run(['draft', 'billing.dsl', '-f', 'json']))), { arch: ok(run(['draft', 'billing.dsl'])) });
});

test('FR-019: check exits 1 on an error finding in every format, and JSON is the diagnostics', () => {
  const dir = folderWith('arch 1\nC: InvoiceStatus (10 rps)\n');
  for (const f of ['toon', 'json', 'text']) assert.equal(run(['check', 'billing.dsl', '-f', f], { cwd: dir }).status, 1, f);
  const ds = JSON.parse(run(['check', 'billing.dsl', '-f', 'json'], { cwd: dir }).stdout);
  assert.deepEqual(ds.map((d) => d.rule), ['unprofiled', 'parse']);
  assert.equal(ok(run(['check', 'billing.dsl'], { cwd: folderWith() })), 'check: 0 finding(s) in (none, using the default)\n\nfindings: 0 results\n');
});

test('FR-020 and FR-021: graph and metrics in JSON', () => {
  const g = JSON.parse(ok(run(['graph', 'billing.dsl', '-f', 'json'])));
  assert.deepEqual(Object.keys(g), ['nodes', 'edges']);
  assert.ok(g.nodes.every((n) => n.id && n.role));
  const m = JSON.parse(ok(run(['metrics', 'billing.dsl', '-f', 'json'])));
  assert.equal(m.availability, 99.95);
});

test('FR-022: rules prints every RULES entry in order, and JSON adds why and fix', () => {
  const lines = ok(run(['rules'])).trim().split('\n');
  assert.equal(lines[0], `rules[${Object.keys(RULES).length}]{id,severity,category,title}:`);
  assert.deepEqual(lines.slice(1).map((l) => l.trim().split(',')[0]), Object.keys(RULES));
  const json = JSON.parse(ok(run(['rules', '-f', 'json'])));
  assert.deepEqual(json, Object.entries(RULES).map(([id, r]) => ({ id, severity: r.severity, category: r.category, title: r.title, why: r.why, fix: r.fix })));
});

test('FR-023: export prints the document in every format, and -o reports in the chosen format', () => {
  const doc = ok(run(['export', 'billing.dsl']));
  for (const f of ['json', 'text']) assert.equal(ok(run(['export', 'billing.dsl', '-f', f])), doc, f);
  const dir = tmp();
  const out = path.join(dir, 'billing.json');
  assert.equal(ok(run(['export', 'billing.dsl', '-o', out])), `export:\n  wrote: ${out}\n  format: 7\n`);
  assert.equal(fs.readFileSync(out, 'utf8'), doc);
  assert.deepEqual(JSON.parse(ok(run(['export', 'billing.dsl', '-o', out, '-f', 'json']))), { wrote: out, format: 7 });
});

test('FR-024: the same files give the same document, and the gate is stricter than decodeDocument', () => {
  assert.equal(ok(run(['export', 'billing.dsl'])), ok(run(['export', 'billing.dsl'])));
  const arch = 'arch 1\nC: InvoiceStatus (10 rps)\n';
  const source = { kind: 'eventline', name: 'billing.dsl', text: fs.readFileSync(path.join(fixtures, 'billing.dsl'), 'utf8') };
  assert.equal(decodeDocument(JSON.stringify({ version: 7, arch, source, positions: {}, history: [] }), { parse }).ok, true);
  failed(run(['graph', 'billing.dsl'], { cwd: folderWith(arch) }), 1, /^error: line 2: InvoiceStatus is a read model/);
});

test('SC-003: the home view names the next commands, and each runs', () => {
  const out = ok(run(['billing.dsl']));
  const hints = [...out.matchAll(/^ {2}- Run `archline-axi ([^`]+)`/gm)].map((m) => m[1]);
  assert.deepEqual(hints.map((h) => h.split(' ')[0]), ['check', 'graph', 'metrics', 'export']);
  const dir = tmp();
  for (const h of hints) {
    const args = h.split(' ').map((a) => (a === 'billing.json' ? path.join(dir, a) : a));
    assert.equal(run(args).status, 0, h);
  }
});

test('SC-004: an exported document opens with decodeDocument and projects as graph prints it', () => {
  const opened = decodeDocument(ok(run(['export', 'billing.dsl'])), { parse });
  assert.equal(opened.ok, true);
  const view = project(opened.value);
  assert.deepEqual({ nodes: view.nodes, edges: view.edges }, JSON.parse(ok(run(['graph', 'billing.dsl', '-f', 'json']))));
});

test('C5 and FR-015: the listing suggests . only when it would run', () => {
  const dir = folderWith('arch 1\n');
  fs.copyFileSync(path.join(dir, 'billing.dsl'), path.join(dir, 'other.dsl'));
  assert.match(ok(run([], { cwd: dir })), /next_step\[2\]:\n {2}- Run `archline-axi billing\.dsl` to see its architecture\n {2}- Run `archline-axi \.` to read every \.dsl file here as one model\n$/);
  fs.writeFileSync(path.join(dir, 'ops.arch'), 'arch 1\n');
  assert.doesNotMatch(ok(run([], { cwd: dir })), /archline-axi \./);
  assert.equal(ok(run([], { cwd: tmp() })), 'models: 0 results\n\nnext_step[1]:\n  - Run `archline-axi <model.dsl>` with a path to an eventline model\n');
  assert.deepEqual(Object.keys(JSON.parse(ok(run(['-f', 'json'], { cwd: dir })))), ['models', 'next_step']);
});

test('a folder model names its export after the folder, and a sidecar with \\r\\n reads as with \\n', () => {
  const dir = folderWith('arch 1\r\nuses style, deploy, data, ops, flow\r\n\r\nstyle eda event-sourced microservices\r\n\r\n\r\n');
  const out = ok(run(['.'], { cwd: dir }));
  assert.match(out, /^style: eda event-sourced microservices$/m);
  assert.match(out, new RegExp(`export \\. -o ${path.basename(dir)}\\.json`));
  const plain = folderWith('arch 1\nuses style, deploy, data, ops, flow\n\nstyle eda event-sourced microservices\n');
  assert.equal(ok(run(['export', 'billing.dsl'], { cwd: dir })), ok(run(['export', 'billing.dsl'], { cwd: plain })));
});

test('an empty model draws the baseline', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'empty.dsl'), '');
  assert.match(ok(run(['graph', 'empty.dsl'], { cwd: dir })), /^nodes\[2\]\{id,role,label,detail\}:\n {2}"b:api-1",api,API Server,\n {2}"b:store",store,Event Store,\n\nedges\[2\]/);
});

test('SC-006: the packed package runs from an empty folder', () => {
  const dir = tmp();
  const [{ filename, files }] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', dir], { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' }));
  const packed = files.map((f) => f.path);
  for (const f of ['bin/archline-axi.mjs', 'bin/cli.mjs', 'bin/output.mjs', 'src/index.js']) assert.ok(packed.includes(f), f);
  execFileSync('tar', ['-xzf', path.join(dir, filename), '-C', dir]);
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'package', 'node_modules'), 'junction');
  const empty = tmp();
  const r = spawnSync(process.execPath, [path.join(dir, 'package', 'bin', 'archline-axi.mjs'), 'rules'], { cwd: empty, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.split('\n')[0], `rules[${Object.keys(RULES).length}]{id,severity,category,title}:`);
});
