import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import kernel from '@productline/kernel';
import { frontline, FRONT, frontExtension } from '../src/index.js';
import { ANNOTATIONS } from '../src/annotations.js';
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

const list = (ann, more = '') => `system S {}\nactor User {}\nUser -> add(a: id)\n  @trigger(type=cli)\n  --[default]--> [e { a }]\nreadmodel V(a: id) = [e*(a)] => { b: id }\n  @query(returns=list) @trigger(type=ui, name="Home") ${ann}\n${more}`;
const seen = 'readmodel One(b: id) = [e(b)] => { a }\n  @query(returns=one) @trigger(type=ui, name="Detail")\n';
const said = (text) => run(text).findings.filter((f) => f.namespace === 'front').map((f) => f.message);
const layout = (text) => run(text).otherGaps.filter((g) => ['front-not-a-list', 'row-without-key'].includes(g.id));

test('FR-027 to FR-034: cards and aside take no value, opens one quoted name, session parameter names', () => {
  assert.deepEqual(run(list('@front.cards @front.aside @front.opens("Detail") @front.session(a , b)')).overlay.elements['view:V'], { cards: true, aside: true, opens: 'Detail', session: ['a', 'b'] });
  for (const [ann, expected] of [
    ['@front.cards(yes)', 'Expected @front.cards with no value'], ['@front.cards()', 'Expected @front.cards with no value'], ['@front.aside(1)', 'Expected @front.aside with no value'],
    ['@front.opens(Detail)', 'Expected @front.opens("ScreenName")'], ['@front.opens', 'Expected @front.opens("ScreenName")'],
    ['@front.session', 'Expected @front.session(parameter, ...)'], ['@front.session(a b)', 'Expected @front.session(parameter, ...)'], ['@front.session("a")', 'Expected @front.session(parameter, ...)'],
  ]) {
    assert.deepEqual(said(list(ann)), [expected], ann);
    assert.deepEqual(run(list(ann)).overlay.elements, {}, ann);
  }
});

test('the annotation file imports nothing, and the form of each passes the parser with a value where | stands', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(here, '..', 'src', 'annotations.js'), 'utf8'), /\bimport\b.*\bfrom\b|\brequire\(/);
  const SAMPLE = { refusals: 'NO="x"', parameters: 'a', screens: 'Home', text: 'None' };
  for (const { namespace, name, on, form, about, values } of ANNOTATIONS) {
    assert.deepEqual([namespace, FRONT.annotations[name].on], ['front', on]);
    assert.ok(about.endsWith('.'), name);
    const value = FRONT.annotations[name].parse(form === '' ? null : form.slice(1, -1).replace('|', SAMPLE[values]), { report: (r) => assert.fail(`${name}: ${r.message}`) });
    assert.notEqual(value, undefined, name);
  }
});

test('FR-033: check 5 reports a screen or a parameter the model does not have, and finds the ones it has', () => {
  const stale = (text) => run(text).coverage.find((i) => i.id === 'stale-front-fact');
  const wrong = stale(list('@front.opens("Detial") @front.session(a, c)', seen));
  assert.deepEqual(wrong.findings, [
    { message: '@front.opens on V names Detial, which the model no longer has', line: 7 },
    { message: '@front.session on V names c, which the model no longer has', line: 7 },
  ]);
  assert.deepEqual(wrong.found.map((e) => e.code), ['a']);
  assert.deepEqual(stale(list('@front.opens("Detail")', seen)).findings, []);
  assert.match(run(list('@front.opens("Detial")', seen)).report, /^5\. .*: @front\.opens on V names Detial, which the model no longer has \(m\.dsl:7\)\.$/m);
});

test('FR-033: cards and opens on a read model that is no list, and a row without the key of the screen it opens, are other gaps', () => {
  assert.deepEqual(layout(list('', seen.replace('name="Detail")', 'name="Detail") @front.cards @front.opens("Home")'))), [
    { id: 'front-not-a-list', message: '@front.cards on One is not drawn, since the model does not say it returns a list or page', line: 9 },
    { id: 'front-not-a-list', message: '@front.opens on One is not drawn, since the model does not say it returns a list or page', line: 9 },
  ]);
  assert.deepEqual(layout(list('@front.opens("Detail")', seen)), []);
  const lacks = list('@front.opens("Detail")', seen).replace('=> { b: id }', '=> { c: id }');
  assert.deepEqual(layout(lacks), [{ id: 'row-without-key', message: 'A row of V opens Detail and does not say which One to show: it has no b', line: 7 }]);
  assert.deepEqual(layout(lacks.replace('name="Detail")', 'name="Detail") @front.session(b)')), [], 'a key of the signed-in person is not asked of a row');
});

test('FR-033: two blocks of one command are one element, so what either has is known, and it is said on the line that says it', () => {
  const block = (who, params, ann = '') => `${who} -> use(${params})\n  @trigger(type=ui, name="P${who}") ${ann}\n  --[default]--> [e { a }]\n`;
  const text = (names) => `system S {}\nactor User {}\nactor Admin {}\n${block('User', 'a: id, m: id', `@front.session(${names})`)}${block('Admin', 'a: id')}`;
  const stale = (names) => run(text(names)).coverage.find((i) => i.id === 'stale-front-fact').findings;
  assert.deepEqual(stale('m'), []);
  assert.deepEqual(stale('x'), [{ message: '@front.session on use names x, which the model no longer has', line: 5 }]);
});

test('a row knows what its own list was asked for', () => {
  assert.deepEqual(layout(list('@front.opens("Detail")', seen).replace('=> { b: id }', '=> { c: id }').replace('readmodel V(a: id)', 'readmodel V(a: id, b: id)')), []);
});
