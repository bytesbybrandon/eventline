// Spec 073: frontline-axi, the agent-ergonomic CLI. Each test names the requirement it checks (plan.md, Requirement to test map).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FRONT, frontline } from '../src/index.js';
import { drawPage } from '../src/design.js';
import { here, parse, check, golden as reportGolden, renamed } from './helpers.js';

const root = path.join(here, '..');
const repo = path.join(root, '..', '..');
const bin = path.join(root, 'bin', 'frontline-axi.mjs');
const fixtures = path.join(here, 'fixtures');
const goldens = path.join(here, 'golden', 'cli');
const engineGolden = (name) => fs.readFileSync(path.join(here, 'golden', 'engine', name), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const FIVE = ['billing.dsl', 'billing-front.dsl', 'twitter-pure.dsl', 'twitter-ui.dsl', 'dup.dsl'];

const run = (args, { cwd = fixtures, nodeArgs = [] } = {}) => spawnSync(process.execPath, [...nodeArgs, bin, ...args], { cwd, encoding: 'utf8' });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'frontline-axi-'));
const ok = (r) => { assert.equal(r.status, 0, r.stderr); return r.stdout; };
const failed = (r, status, stderr) => {
  assert.equal(r.status, status, `exit ${r.status}: ${r.stderr}`);
  assert.equal(r.stdout, '');
  if (stderr instanceof RegExp) assert.match(r.stderr, stderr); else assert.equal(r.stderr, stderr);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
};
// SC-001: each command's output on billing.dsl, recorded from the real run with UPDATE_GOLDENS=1.
function golden(name, text) {
  const file = path.join(goldens, `${name}.txt`);
  if (process.env.UPDATE_GOLDENS) { fs.mkdirSync(goldens, { recursive: true }); fs.writeFileSync(file, text); }
  assert.equal(text, fs.readFileSync(file, 'utf8'), name);
}
const withoutWireframe = (text) => text.split('\n').filter((l) => !l.startsWith('wireframe: ')).join('\n');

test('FR-001 to FR-003: one package, frontline-axi 0.3.0, publishable, with the CLI and the library', () => {
  assert.equal(pkg.name, 'frontline-axi');
  assert.equal(pkg.version, '0.3.0');
  assert.equal(pkg.private, undefined);
  assert.equal(pkg.main, 'src/index.js');
  assert.equal(pkg.exports['.'], './src/index.js');
  assert.deepEqual(pkg.bin, { 'frontline-axi': 'bin/frontline-axi.mjs' });
  assert.deepEqual(pkg.files, ['bin', 'src']);
  assert.match(pkg.dependencies['eventline-axi'], /eventline-axi-1\.29\.0\.tgz$/);
  assert.match(pkg.dependencies['@productline/kernel'], /kernel-0\.1\.2\.tgz$/);
  assert.equal(fs.existsSync(path.join(root, 'bin', 'frontline.mjs')), false);
});

test('FR-004: no reference to the old package or command is left outside specs/, and the lockfile names the new one', () => {
  for (const pattern of ['"frontline":', 'node_modules/frontline"', 'bin/frontline.mjs', "from 'frontline'"]) {
    // pages.json names frontline's page address under the key "frontline" (spec 075 FR-020), not the old package.
    const r = spawnSync('git', ['grep', '-n', '-F', pattern, '--', '.', ':!specs', ':!products/frontline/test/cli.test.js', ':!pages.json'], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.stdout, '', pattern);
  }
  const lock = JSON.parse(fs.readFileSync(path.join(repo, 'package-lock.json'), 'utf8')).packages;
  assert.equal(lock['node_modules/frontline-axi'].resolved, 'products/frontline');
  const entry = lock['products/frontline'];
  assert.deepEqual([entry.name, entry.version, entry.bin], ['frontline-axi', '0.3.0', { 'frontline-axi': 'bin/frontline-axi.mjs' }]);
});

test('SC-002 and FR-007: --version and -v print the version and resolve nothing but the entry', () => {
  const hooks = "data:text/javascript,import{registerHooks}from'node:module';registerHooks({resolve(s,c,n){const r=n(s,c);process.stderr.write('RESOLVED '+r.url+'\\n');return r}})";
  for (const flag of ['--version', '-v']) {
    const r = run([flag], { nodeArgs: ['--import', hooks] });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, `${pkg.version}\n`);
    const resolved = [...r.stderr.matchAll(/^RESOLVED (.+)$/gm)].map((m) => m[1]);
    assert.ok(resolved.some((u) => u.endsWith('/bin/frontline-axi.mjs')), resolved.join('\n'));
    assert.deepEqual(resolved.filter((u) => /\/src\/|eventline-axi|kernel|cli\.mjs|output\.mjs/.test(u)), []);
  }
});

test('SC-001 and FR-017a: the listing, with and without models', () => {
  golden('listing', ok(run([])));
  const dir = tmp();
  assert.equal(ok(run([], { cwd: dir })), 'models: 0 results\n\nnext_step[1]:\n  - Run `frontline-axi <model.dsl>` with a path to an eventline model\n');
  const json = JSON.parse(ok(run(['-f', 'json'])));
  assert.deepEqual(json.models.map((m) => m.file), ['accepted.dsl', 'examples.dsl', 'flows.dsl', 'tool-library.dsl', ...FIVE].sort());
  assert.deepEqual(Object.keys(json), ['models', 'next_step']);
  assert.equal(ok(run(['-f', 'text'])), ok(run([])));
});

test('SC-001 and FR-017: the home view, its JSON and text', () => {
  golden('home', ok(run(['billing.dsl'])));
  const json = JSON.parse(ok(run(['billing.dsl', '-f', 'json'])));
  assert.deepEqual(Object.keys(json), ['model', 'counts', 'next_step']);
  assert.deepEqual(json.counts, { stated_screens: 1, suggested_screens: 2, checks: 5, checks_passed: 1, coverage: 4, gaps: 3, errors: 0, warnings: 0, infos: 3 });
  assert.equal(ok(run(['billing.dsl', '-f', 'text'])), ok(run(['billing.dsl'])));
  // twitter-ui suggests no screen, so the screens hint names no @trigger lines.
  assert.match(ok(run(['twitter-ui.dsl'])), /- Run `frontline-axi screens twitter-ui\.dsl` to list the screens\n/);
});

test('SC-001 and FR-018: screens, the lines to copy and the elements with no screen', () => {
  golden('screens', ok(run(['screens', 'billing.dsl'])));
  assert.match(ok(run(['screens', 'twitter-ui.dsl'])), /^screens\[3\]\{name,kind,used_by,parts\}:\n {2}HomeScreen,stated,User,3\n {2}TweetScreen,stated,User,4\n {2}ProfileScreen,stated,User,2\n\ncopy: 0 results\n\nno_screen\[1\]/);
  const json = JSON.parse(ok(run(['screens', 'billing.dsl', '-f', 'json'])));
  assert.deepEqual(Object.keys(json), ['screens', 'no_screen']);
  assert.equal(json.screens.length, 3);
  assert.doesNotMatch(JSON.stringify(json), /"branches"/);
});

test('spec 080 FR-007: play prints the flows and their stops, in the three formats', () => {
  golden('play', ok(run(['play', 'flows.dsl'])));
  const { flows } = JSON.parse(ok(run(['play', 'flows.dsl', '-f', 'json'])));
  assert.deepEqual(flows.map((f) => f.name), ['Handle', 'Unattended', 'Unclear', 'Either', 'Keys', 'Passed', 'Logged']);
  assert.deepEqual(Object.keys(flows[0].stops[0]).sort(), ['gaps', 'press', 'records', 'screen', 'sees', 'stated', 'steps', 'who']);
  assert.match(ok(run(['play', 'flows.dsl', '-f', 'text'])), /^flows:\nname: Handle, stops: 2, screens: 2, people: Agent, line: \d+\n/);
  const one = ok(run(['play', 'flows.dsl', 'Keys']));
  assert.match(one, /^flows\[1\]\{name,stops,screens,people,line\}:\n {2}Keys,2,2,Agent,\d+\n\nstops\[2\]\{flow,stop,screen,who,sees,press,records,gap\}:\n/);
});

test('spec 080 FR-007: play on a model with no flow shows the form of one; an unknown flow exits 2 with the names there are', () => {
  const none = ok(run(['play', 'billing.dsl']));
  assert.match(none, /^flows: 0 results\n\nnext_step\[1\]:\n {2}- "billing\.dsl has no flow: add a line such as flow Name /);
  assert.deepEqual(Object.keys(JSON.parse(ok(run(['play', 'billing.dsl', '-f', 'json'])))), ['flows', 'next_step']);
  // The form it shows is one eventline reads.
  const dir = tmp();
  const line = JSON.parse(ok(run(['play', 'billing.dsl', '-f', 'json']))).next_step[0].split('such as ')[1];
  fs.writeFileSync(path.join(dir, 'm.dsl'), `${fs.readFileSync(path.join(fixtures, 'billing.dsl'), 'utf8')}\n${line}\n`);
  assert.match(ok(run(['play', 'm.dsl'], { cwd: dir })), /^flows\[1\]/);
  failed(run(['play', 'flows.dsl', 'Nope']), 2, 'error: unknown flow \'Nope\'\nhelp[1]:\n  - "Flows in flows.dsl: Handle, Unattended, Unclear, Either, Keys, Passed, Logged"\n');
  failed(run(['play', 'billing.dsl', 'Nope']), 2, /Flows in billing\.dsl: none/);
  failed(run(['play']), 2, /Usage: frontline-axi play <model> \[<flow>\]/);
});

test('spec 080: the home view suggests play only for a model with a flow', () => {
  assert.match(ok(run(['twitter-ui.dsl'])), /- Run `frontline-axi play twitter-ui\.dsl` to walk its 1 flow\(s\)\n/);
  assert.doesNotMatch(ok(run(['billing.dsl'])), / play /);
});

test('SC-001 and FR-019: check prints the findings in the report\'s order, with severity, and exits 0 on gaps', () => {
  golden('check', ok(run(['check', 'billing.dsl'])));
  const json = JSON.parse(ok(run(['check', 'billing.dsl', '-f', 'json'])));
  assert.deepEqual(Object.keys(json), ['coverage', 'otherGaps', 'findings']);
  assert.deepEqual(json.coverage.map((c) => c.id), ['unoffered-command', 'unshown-read-model', 'unmessaged-refusal', 'list-without-empty', 'stale-front-fact']);
  const r = run(['check', 'dup.dsl']);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /\n {2}finding,info,boundaries,[^\n]*,\n/);
  assert.match(r.stdout, /\n {2}finding,error,annotation-kind,[^\n]*,11\n/);
});

test('FR-019 and US2.3: a renamed code gives a stale-front-fact row and an unmessaged refusal', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'billing-front.dsl'), renamed());
  const out = ok(run(['check', 'billing-front.dsl'], { cwd: dir }));
  assert.match(out, /\n {2}coverage,info,unmessaged-refusal,AMOUNT_NOT_POSITIVE on InvoicesPage has no message,22\n/);
  assert.match(out, /\n {2}coverage,info,stale-front-fact,[^\n]*AMOUNT_INVALID[^\n]*,21\n/);
});

test('spec 080 FR-010: check says how many checks pass, for each check in JSON, and --all lists them', () => {
  assert.match(ok(run(['check', 'billing.dsl'])), /^check: 10 finding\(s\) in billing\.dsl\ncoverage: 1 of 5 checks pass\n\n/);
  const numbers = (r) => JSON.parse(ok(r)).coverage.map((c) => [c.checks, c.checks_passed]);
  assert.deepEqual(numbers(run(['check', 'billing-front.dsl', '-f', 'json'])), [[2, 1], [2, 0], [1, 1], [0, 0], [0, 0]]);
  assert.equal(JSON.parse(ok(run(['check', 'billing.dsl', '-f', 'json']))).coverage[0].passing, undefined);
  golden('check-all', ok(run(['check', 'billing-front.dsl', '--all'])));
  const json = JSON.parse(ok(run(['check', 'billing-front.dsl', '--all', '-f', 'json']))).coverage;
  assert.deepEqual(json.map((c) => c.passing.map((p) => p.counted)), [[true], [], [true], [], [false]]);
  // The text form stays the contract's report, with the list after it only when --all asks for one.
  const text = ok(run(['check', 'billing-front.dsl', '-f', 'text']));
  assert.ok(ok(run(['check', 'billing-front.dsl', '--all', '-f', 'text'])).startsWith(`${text}\npassing:\nrule: unoffered-command, `));
});

test('FR-020: check -f text prints contract 1.5\'s report without the wireframe line', () => {
  assert.equal(ok(run(['check', 'billing.dsl', '-f', 'text'])), withoutWireframe(reportGolden('billing.txt')));
  assert.equal(ok(run(['check', 'billing-front.dsl', '-f', 'text'])), withoutWireframe(reportGolden('billing-front.txt')));
});

test('SC-003a: an accepted error neither counts nor fails; a malformed @front annotation does both, in every format', () => {
  for (const format of ['toon', 'json', 'text']) {
    const accepted = run(['check', 'accepted.dsl', '-f', format]);
    assert.equal(accepted.status, 0, `${format}: ${accepted.stderr}`);
    assert.match(accepted.stdout, /\(accepted: closed comes later\)/);
  }
  assert.match(ok(run(['check', 'accepted.dsl'])), /\n {2}finding,accepted,unknown-return,"[^\n]*\(accepted: closed comes later\)",2\n/);
  assert.equal(JSON.parse(ok(run(['check', 'accepted.dsl', '-f', 'json']))).findings.find((f) => f.rule === 'unknown-return').severity, 'accepted');
  assert.equal(JSON.parse(ok(run(['accepted.dsl', '-f', 'json']))).counts.errors, 0);
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'bad.dsl'), fs.readFileSync(path.join(fixtures, 'billing-front.dsl'), 'utf8').replace(/@front\.message\([^)]*\)/, '@front.message(nope)'));
  for (const format of ['toon', 'json', 'text']) assert.equal(run(['check', 'bad.dsl', '-f', format], { cwd: dir }).status, 1, format);
  assert.equal(JSON.parse(ok(run(['bad.dsl', '-f', 'json'], { cwd: dir }))).counts.errors, 1);
});

test('FR-021 and SC-004: draw writes the recorded wireframe and says so; another file is overwritten', () => {
  const dir = tmp();
  for (const name of FIVE) {
    const out = path.join(dir, name.replace(/\.dsl$/, '.html'));
    const r = run(['draw', name, '-o', out]);
    assert.ok(r.status === 0, r.stderr);
    assert.equal(fs.readFileSync(out, 'utf8'), engineGolden(name.replace(/\.dsl$/, '.html')));
  }
  const out = path.join(dir, 'b.html');
  fs.writeFileSync(out, 'old');
  assert.equal(ok(run(['draw', 'billing.dsl', '-o', out])), `draw:\n  wrote: ${out}\n  screens: 3\n`);
  assert.match(fs.readFileSync(out, 'utf8'), /^<!DOCTYPE html>/);
  assert.deepEqual(JSON.parse(ok(run(['draw', 'billing.dsl', '-o', out, '-f', 'json']))), { wrote: out, screens: 3 });
  fs.writeFileSync(path.join(dir, 'bad.dsl'), 'actor {\n');
  failed(run(['draw', 'bad.dsl', '-o', 'never.html'], { cwd: dir }), 1, /^error: parse failed: bad\.dsl:1: /);
  assert.equal(fs.existsSync(path.join(dir, 'never.html')), false);
});

test('spec 080 FR-016: design writes the page and says what it wrote and in which theme; it needs -o and never writes over the model', () => {
  const dir = tmp();
  const out = path.join(dir, 'b.html');
  assert.equal(ok(run(['design', 'billing.dsl', '-o', out])), `design:\n  wrote: ${out}\n  screens: 3\n  states: 5\n  flows: 0\n  theme: "plain: no tokens file was given"\n`);
  const text = fs.readFileSync(path.join(fixtures, 'billing.dsl'), 'utf8');
  assert.equal(fs.readFileSync(out, 'utf8'), drawPage(frontline(text, { parse, check, file: 'billing.dsl' }), { file: 'billing.dsl' }));
  assert.equal(JSON.parse(ok(run(['design', 'billing.dsl', '-o', out, '-f', 'json']))).states, 5);
  failed(run(['design', 'billing.dsl']), 2, /^error: design needs -o <file\.html>\nhelp\[1\]:\n {2}- "Usage: frontline-axi design <model> -o <file\.html> \[--tokens <tokens\.json>\]"\n$/);
  failed(run(['design', 'billing.dsl', '-o', './billing.dsl']), 2, /^error: -o \.\/billing\.dsl would overwrite the model\nhelp\[1\]:\n {2}- Write the design to a \.html file\n$/);
  const ro = path.join(dir, 'no', 'x.html');
  failed(run(['design', 'billing.dsl', '-o', ro]), 74, `error: cannot write ${ro}: ENOENT\n`);
});

test('spec 080 FR-042 to FR-044: tokens lists the names, writes a file to start from and checks one; design draws in its look', () => {
  golden('tokens', ok(run(['tokens'])));
  assert.equal(JSON.parse(ok(run(['tokens', '-f', 'json']))).length, 29);
  const cwd = tmp();
  const at = (name) => path.join(cwd, name);
  fs.copyFileSync(path.join(fixtures, 'billing.dsl'), at('billing.dsl'));
  assert.equal(ok(run(['tokens', '-o', 'start.json'], { cwd })), 'tokens:\n  wrote: start.json\n  names: 29\n');
  failed(run(['tokens', '-o', 'start.json'], { cwd }), 2, /^error: start\.json exists\nhelp\[1\]:\n {2}- Name a new file\n$/);
  failed(run(['tokens', 'start.json', '-o', 'x.json'], { cwd }), 2, /reads none/);
  assert.equal(JSON.parse(ok(run(['tokens', 'start.json', '-f', 'json'], { cwd }))).tokens.every((t) => t.from === 'file'), true);

  assert.doesNotMatch(ok(run(['tokens', 'start.json'], { cwd })), /Not in the file|Tokens frontline does not use/);
  fs.writeFileSync(at('unused.json'), '{"color":{"accent":{"$value":"#0a6349"}},"brand":{"x":{"$value":1}}}');
  assert.match(ok(run(['tokens', 'unused.json'], { cwd })), /Tokens frontline does not use: 1"?\n/);

  fs.writeFileSync(at('brand.json'), '{"brand":{"color":{"accent":{"$value":"#ffee00"},"acent":{"$value":"#000000"}},"font":{"body":{"$value":"Inter"}}}}');
  golden('tokens-brand', ok(run(['tokens', 'brand.json'], { cwd })));
  const text = ok(run(['design', 'billing.dsl', '-o', 'b.html', '--tokens', 'brand.json'], { cwd }));
  golden('design-brand', text);
  assert.match(text, /theme: "brand\.json: 2 of 29 names"/);
  assert.match(text, /color\.on-accent on color\.accent has a contrast of 1\.2 to 1, under 4\.5, so it is drawn in #000000/);
  assert.match(fs.readFileSync(at('b.html'), 'utf8'), /--t-accent: #ffee00;/);
  assert.equal(JSON.parse(ok(run(['design', '--tokens', 'brand.json', 'billing.dsl', '-o', 'b.html', '-f', 'json'], { cwd }))).notes.length, 5);

  fs.writeFileSync(at('bad.json'), '{"color":{"accent":"#0a6349","text":{"$value":"red"}}}');
  for (const args of [['tokens', 'bad.json'], ['design', 'billing.dsl', '-o', 'no.html', '--tokens', 'bad.json']]) {
    failed(run(args, { cwd }), 1, /^error: "?bad\.json cannot be used, problems: 2"?\nhelp\[2\]:\n.*color\.text cannot be .*\n.*color\.accent has no \$value/);
  }
  assert.equal(fs.existsSync(at('no.html')), false);
  failed(run(['design', 'billing.dsl', '-o', 'brand.json', '--tokens', 'brand.json'], { cwd }), 2, /would overwrite the tokens file/);
  fs.symlinkSync(at('brand.json'), at('link.json'));
  fs.linkSync(at('billing.dsl'), at('hard.dsl'));
  failed(run(['design', 'billing.dsl', '-o', 'link.json', '--tokens', 'brand.json'], { cwd }), 2, /would overwrite the tokens file/);
  failed(run(['draw', 'billing.dsl', '-o', 'hard.dsl'], { cwd }), 2, /would overwrite the model/);
  failed(run(['tokens', ''], { cwd }), 74, 'error: cannot read : ENOENT\n');
  failed(run(['tokens', '', '-o', 'x.json'], { cwd }), 2, /reads none/);
  fs.symlinkSync('loop', at('loop'));
  failed(run(['draw', 'billing.dsl', '-o', 'loop'], { cwd }), 74, 'error: cannot write loop: ELOOP\n');
  failed(run(['draw', 'loop', '-o', 'x.html'], { cwd }), 74, 'error: cannot read loop: ELOOP\n');
  failed(run(['design', 'billing.dsl', '-o', 'x.html', '--tokens', 'loop'], { cwd }), 74, 'error: cannot read loop: ELOOP\n');
  failed(run(['tokens', 'none.json'], { cwd }), 74, 'error: cannot read none.json: ENOENT\n');
});

test('SC-001 and FR-022: rules lists the five front rules; JSON adds why and fix', () => {
  golden('rules', ok(run(['rules'])));
  const json = JSON.parse(ok(run(['rules', '-f', 'json'])));
  assert.deepEqual(json.map((r) => r.id), FRONT.rules.map((r) => r.id));
  assert.deepEqual(Object.keys(json[0]), ['id', 'severity', 'category', 'title', 'why', 'fix']);
});

test('FR-008: --help, -h and help list the commands; help draw and draw --help list its flags', () => {
  golden('help', ok(run(['--help'])));
  for (const args of [['-h'], ['help']]) assert.equal(ok(run(args)), ok(run(['--help'])));
  assert.match(ok(run(['--help'])), /^commands\[9\]\{usage,does\}:\n {2}"frontline-axi \[<model>\]",/m);
  const draw = ok(run(['help', 'draw']));
  assert.match(draw, /^usage: frontline-axi draw <model> -o <file\.html>$/m);
  assert.match(draw, /- "-o, --out <file>"/);
  assert.equal(ok(run(['draw', '--help'])), draw);
  failed(run(['help', 'nope']), 2, /^error: unknown command 'nope'\n/);
});

test('FR-006, FR-009 and FR-010: bad invocations exit 2 with the valid values, before the model is read', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'bad.dsl'), 'actor {\n');
  failed(run(['check', 'billing.dsl', '-f', 'yaml']), 2, "error: unknown format 'yaml'\nhelp[1]:\n  - \"Use -f toon, -f json or -f text\"\n");
  failed(run(['check', 'bad.dsl', '--bogus'], { cwd: dir }), 2, /^error: unknown option '--bogus'\nhelp\[1\]:\n {2}- "Valid flags for check: -f, --format <toon\|json\|text>; -h, --help; --all"\n$/);
  failed(run(['check', 'billing.dsl', '-o', 'x.html']), 2, /^error: unknown option '-o'\n/);
  failed(run(['check', 'billing.dsl', '-f']), 2, /^error: option '-f, --format <value>' needs a value\n|^error: option '-f' needs a value\n/);
  failed(run(['check', 'billing.dsl', '--help=x']), 2, /^error: option '-h, --help' takes no value\n/);
  failed(run(['check']), 2, /^error: check needs a model\nhelp\[1\]:\n {2}- "Usage: frontline-axi check <model> \[--all\]"\n$/);
  failed(run(['check', 'a.dsl', 'b.dsl']), 2, /^error: unexpected argument 'b\.dsl'\n/);
  failed(run(['draw', 'billing.dsl']), 2, /^error: draw needs -o <file\.html>\nhelp\[1\]:\n {2}- "Usage: frontline-axi draw <model> -o <file\.html>"\n$/);
  for (const spelling of ['billing.dsl', './billing.dsl', path.join(fixtures, 'billing.dsl')]) {
    failed(run(['draw', 'billing.dsl', '-o', spelling]), 2, new RegExp(`^error: -o ${spelling.replace(/[.\\/]/g, '\\$&')} would overwrite the model\n`));
  }
  // FR-009: the -o guard runs before the broken model is read.
  failed(run(['draw', 'bad.dsl', '-o', 'bad.dsl'], { cwd: dir }), 2, /would overwrite the model/);
});

test('FR-011 and FR-012: unknown command words, model paths and folders', () => {
  failed(run(['nosuch']), 2, /^error: unknown command 'nosuch'\nhelp\[1\]:\n {2}- "Commands: screens, check, play, draw, design, tokens, rules, help"\n$/);
  failed(run(['missing.dsl']), 74, 'error: cannot read missing.dsl: ENOENT\n');
  failed(run(['no/such']), 74, 'error: cannot read no/such: ENOENT\n');
  failed(run(['.']), 2, /^error: \. is a folder; frontline-axi reads one \.dsl file\nhelp\[1\]:\n/);
  const dir = tmp();
  fs.copyFileSync(path.join(fixtures, 'billing.dsl'), path.join(dir, 'model'));
  assert.match(ok(run(['model'], { cwd: dir })), /^description: /);
});

test('FR-013: each error maps to its exit code and message', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'bad.dsl'), 'actor {\n');
  failed(run(['bad.dsl'], { cwd: dir }), 1, /^error: parse failed: bad\.dsl:1: /);
  const ro = path.join(tmp(), 'missing-folder', 'out.html');
  failed(run(['draw', 'billing.dsl', '-o', ro]), 74, `error: cannot write ${ro}: ENOENT\n`);
  // A throw from the engine on a model that parsed is a bug in frontline, not the user's input.
  const boom = "data:text/javascript,import{registerHooks}from'node:module';registerHooks({load(u,c,n){const r=n(u,c);if(u.endsWith('/src/index.js'))r.source=String(r.source).replace('export function frontline(','export function frontline(){throw new Error(\\'broken\\')}\\nfunction original(');return r}})";
  failed(run(['check', 'billing.dsl'], { nodeArgs: ['--import', boom] }), 70, 'error: frontline-axi hit an unexpected error: broken\n');
  const out = 'data:text/javascript,process.stdout.write=()=>{throw new TypeError("boom")}';
  failed(run(['rules'], { nodeArgs: ['--import', out] }), 70, 'error: frontline-axi hit an unexpected error: boom\n');
});

test('FR-016: after an error, help is a TOON list on stderr', () => {
  assert.match(run(['nosuch']).stderr, /\nhelp\[1\]:\n {2}- /);
});

test('FR-023: the same model and arguments give the same output and exit code', () => {
  for (const name of FIVE) {
    for (const args of [[name], ['screens', name], ['check', name], ['check', name, '-f', 'json']]) {
      const [a, b] = [run(args), run(args)];
      assert.deepEqual([a.status, a.stdout], [b.status, b.stdout], args.join(' '));
    }
  }
  assert.equal(run(['check', 'dup.dsl']).status, 1);
});

test('SC-003: each next_step of the home view runs', () => {
  const dir = tmp();
  fs.copyFileSync(path.join(fixtures, 'billing.dsl'), path.join(dir, 'billing.dsl'));
  const hints = JSON.parse(ok(run(['billing.dsl', '-f', 'json'], { cwd: dir }))).next_step;
  assert.equal(hints.length, 3);
  for (const hint of hints) {
    const args = /^Run `frontline-axi ([^`]+)`/.exec(hint)[1].split(' ');
    assert.equal(run(args, { cwd: dir }).status, 0, hint);
  }
  assert.ok(fs.existsSync(path.join(dir, 'billing.frontline.html')));
});

test('SC-006: the packed package runs from an empty folder', () => {
  const dir = tmp();
  const [{ filename, files }] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', dir], { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' }));
  const packed = files.map((f) => f.path);
  for (const f of ['bin/frontline-axi.mjs', 'bin/cli.mjs', 'bin/output.mjs', 'src/index.js']) assert.ok(packed.includes(f), f);
  assert.ok(!packed.some((f) => f.startsWith('test/')));
  execFileSync('tar', ['-xzf', path.join(dir, filename), '-C', dir]);
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'package', 'node_modules'), 'junction');
  const empty = tmp();
  const r = spawnSync(process.execPath, [path.join(dir, 'package', 'bin', 'frontline-axi.mjs'), 'rules'], { cwd: empty, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.split('\n')[0], `rules[${FRONT.rules.length}]{id,severity,category,title}:`);
});
