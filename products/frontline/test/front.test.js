import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import kernel from '@productline/kernel';
import { frontline, FRONT, frontExtension } from '../src/index.js';
import { parse, check, fixture, here, FIXTURES } from './helpers.js';

const run = (text) => frontline(text, { parse, check, file: 'm.dsl' });
const model = (ann) => `actor User {}\nUser -> c(a)\n  ${ann}\n  --[x]--> reject NO\n  --[default]--> [e { a }]\nreadmodel V(a) = [e(a)] => { a }\n  @query(returns=list)\n`;

test('@front.message reads one or several CODE="text" pairs, with \\" for a quote', () => {
  assert.deepEqual(run(model('@front.message(NO="Not now")')).overlay.elements, { 'command:c': { message: { NO: 'Not now' } } });
  assert.deepEqual(run(model('@front.message(NO="Say \\"no\\", then stop", B2="b")')).overlay.elements['command:c'].message, { NO: 'Say "no", then stop', B2: 'b' });
});

test('@front.empty reads one quoted string on a read model', () => {
  const text = model('').replace('@query(returns=list)', '@query(returns=list) @front.empty("Nothing yet")');
  assert.deepEqual(run(text).overlay.elements['view:V'], { empty: 'Nothing yet' });
});

test('a malformed value gives one front finding and no fact, and never throws', () => {
  for (const [ann, expected] of [['@front.message(no="x")', 'Expected @front.message(CODE="text", ...)'], ['@front.message(NO=x)', 'Expected @front.message(CODE="text", ...)'], ['@front.message()', 'Expected @front.message(CODE="text", ...)']]) {
    const out = run(model(ann));
    assert.deepEqual(out.overlay.elements, {});
    assert.deepEqual(out.findings.filter((f) => f.namespace === 'front').map((f) => [f.message, f.line]), [[expected, 3]]);
  }
  const bad = run(model('').replace('@query(returns=list)', '@front.empty(Nothing)'));
  assert.deepEqual(bad.findings.filter((f) => f.namespace === 'front').map((f) => f.message), ['Expected @front.empty("text")']);
});

test('the overlay the engine captures is the one check() hands a rule, on every fixture', () => {
  const PROBE = kernel.defineExtension({
    namespace: 'probe', version: '0.0.1', requires: {},
    rules: [{ id: 'see', tier: 'extension', severity: 'info', category: 'x', title: 't', why: 'w', fix: 'f', check: () => [] }],
  });
  for (const name of [...FIXTURES, 'dup.dsl']) {
    let seen = null;
    const spy = frontExtension((o) => { seen = JSON.parse(JSON.stringify(o)); });
    check(parse(fixture(name)), { extensions: [spy, PROBE] });
    assert.deepEqual(JSON.parse(JSON.stringify(run(fixture(name)).overlay)), seen, name);
  }
  assert.deepEqual(run(fixture('dup.dsl')).overlay.elements['view:Inv'], undefined);
});

test('FRONT clears eventline\'s unchecked-namespace note and defines five coverage rules with title, why and fix', () => {
  assert.ok(check(parse(fixture('billing-front.dsl'))).some((f) => f.rule === 'unchecked-namespace'));
  assert.ok(!check(parse(fixture('billing-front.dsl')), { extensions: [FRONT] }).some((f) => f.rule === 'unchecked-namespace'));
  assert.deepEqual(FRONT.rules.map((r) => r.id), ['unoffered-command', 'unshown-read-model', 'unmessaged-refusal', 'list-without-empty', 'stale-front-fact']);
  for (const r of FRONT.rules) for (const k of ['title', 'why', 'fix']) assert.ok(r[k].length > 10, `${r.id} ${k}`);
});

test('the engine imports neither eventline-axi nor a node: module', () => {
  const dir = path.join(here, '..', 'src');
  for (const f of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(text, /from\s+['"](eventline-axi|node:)/, f);
    assert.doesNotMatch(text, /require\(/, f);
  }
});
