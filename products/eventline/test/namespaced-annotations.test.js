'use strict';

// Namespaced annotations @ns.name(...) (#157): the parse output, the parse errors, the two rules and extensions.
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, check } = require('../lib/index.js');

const CMD = (ann) => `user -> go() ${ann}\n  --[default]--> [x-done { id }]`;
const ns = (rows) => rows.map(({ namespace, name, raw, line }) => ({ namespace, name, raw, line }));

test('a namespaced annotation goes to namespaced with its raw text and line, not to annotations', () => {
  const m = parse(CMD('@arch.op(rps=2000) @arch.flag @note("x")'));
  const c = m.commands[0];
  assert.deepEqual(c.namespaced, [{ namespace: 'arch', name: 'op', raw: 'rps=2000', line: 1 }, { namespace: 'arch', name: 'flag', raw: null, line: 1 }]);
  assert.deepEqual(Object.keys(c.annotations), ['note']);
  assert.ok(!('arch' in c.annotations));
});

test('raw keeps comments, spacing and a ) inside a string, as written', () => {
  const m = parse(`user -> go() @arch.op( rps = 2000, // peak
    note = "a ) b" /* block */ )
  --[default]--> [x-done { id }]`);
  assert.deepEqual(m.commands[0].namespaced, [{ namespace: 'arch', name: 'op', raw: ' rps = 2000, // peak\n    note = "a ) b" /* block */ ', line: 1 }]);
});

test('every element kind takes namespaced annotations, and parse -f json shows them on its own entry', () => {
  const m = parse(`context Billing @arch.ctx(1) {
  boundary Invoice(invoiceId) @arch.b
  view Totals(id) = [x-done*(id)] => { n: count(x-done*(id)) } @arch.v
}
actor user @arch.a
service Mailer @arch.s
worker mailer { concurrency: 1 } @arch.w
event x-done { id } @arch.e
user -> go() @arch.c
  --[default]--> [x-done { id }]
x-done @arch.p
  -> mailer -> go()
from [Totals] @arch.f1 @arch.f2 -> mailer -> go()
`);
  const json = JSON.parse(JSON.stringify(m.toJSON()));
  const names = (x) => x.namespaced.map((a) => a.name);
  assert.deepEqual(names(json.contexts[0]), ['ctx']);
  assert.deepEqual(names(json.boundaries[0]), ['b']);
  assert.deepEqual(names(json.views[0]), ['v']);
  assert.deepEqual(names(json.actors[0]), ['a']);
  assert.deepEqual(names(json.services[0]), ['s']);
  assert.deepEqual(names(json.workers[0]), ['w']);
  assert.deepEqual(names(json.commands[0]), ['c']);
  assert.deepEqual(names(json.policies[0]), ['p']);
  assert.deepEqual(names(json.policies[1]), ['f1', 'f2']);
  assert.deepEqual(names(json.events.find((e) => e.name === 'x-done').declared), ['e']);
  assert.equal(json.contexts[0].namespaced[0].line, 1);
  assert.equal(json.views[0].namespaced[0].line, 3);
});

test('an element with no namespaced annotation has no namespaced key, and its JSON is unchanged', () => {
  const m = parse(CMD('@note("x")') + '\nevent x-done { id }');
  assert.ok(!('namespaced' in m.commands[0]));
  assert.ok(!('namespaced' in m.events.get('x-done').declared));
});

test('a command written in two blocks keeps one list per block', () => {
  const m = parse(`alice -> save(id) @arch.one
  --[default]--> [item-saved { id }]
bob -> save(id) @arch.two
  --[default]--> [item-saved { id }]`);
  assert.deepEqual(m.commands.map((c) => ns(c.namespaced).map((a) => a.name)), [['one'], ['two']]);
  assert.deepEqual(m.commands.map((c) => c.namespaced[0].line), [1, 3]);
});

const fails = (src, message) => assert.throws(() => parse(src), (e) => { assert.equal(e.message, message); return true; });

test('a namespaced annotation on a fact or an emission is a parse error', () => {
  fails('user -> go() on [x-done @arch.y]\n  --[default]--> [x-done { id }]', '@arch.y goes on the command, read model, policy or declaration, not on an event in a list (line 1)');
  fails('user -> go()\n  --[default]--> [x-done { id } @arch.y(1)]', '@arch.y goes on the command, read model, policy or declaration, not on an event in a list (line 2)');
});

test('@eventline.<name> is a parse error everywhere, a fact included', () => {
  fails(CMD('@eventline.slice("x")'), "eventline's own annotations have no namespace; write @slice (line 1)");
  fails('user -> go() on [x-done @eventline.fresh]\n  --[default]--> [x-done { id }]', "eventline's own annotations have no namespace; write @fresh (line 1)");
});

test('a namespace outside the id form, a <...> value and a missing name are parse errors', () => {
  const form = 'is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters (line 1)';
  fails(CMD('@Arch.op'), `"Arch" ${form}`);
  fails(CMD('@Eventline.slice'), `"Eventline" ${form}`);
  fails(CMD('@arch.op<1s>'), "Write @arch.op(...) with parentheses; the <...> form is eventline's own (line 1)");
  fails('user -> go() @arch.\n  --[default]--> [x-done { id }]', 'Expected an annotation name after the namespace, found end of input (line 1)');
  fails(CMD('@arch. op'), 'Expected an annotation name after the namespace, found "op" (line 1)');
  assert.throws(() => parse('user -> go() @arch.op(\n  --[default]--> [x-done { id }]'), /Unclosed "\("/);
});

const findings = (src, rule, opts) => check(parse(src), opts).filter((f) => f.rule === rule);

test('unknown-annotation warns on a name eventline does not know, with the nearest known name', () => {
  const [f, ...rest] = findings(CMD('@slcie("Checkout")'), 'unknown-annotation');
  assert.deepEqual(rest, []);
  assert.equal(f.severity, 'warn');
  assert.equal(f.profile, 'core');
  assert.equal(f.line, 1);
  assert.equal(f.message, '@slcie is not an eventline annotation; did you mean @slice?');
  assert.equal(findings('view Totals(id) = [x-done*(id)] => { n: count(x-done*(id)) } @plannd', 'unknown-annotation')[0].message, '@plannd is not an eventline annotation; did you mean @planned?');
});

test('unknown-annotation suggests a namespace when no known name is close', () => {
  assert.deepEqual(findings(CMD('@p99(100ms)'), 'unknown-annotation').map((f) => f.message), ['@p99 is not an eventline annotation; if a tool reads it, give it a namespace, as in @<tool>.p99']);
});

test('unknown-annotation reports once per name per element, on every element kind, and the model still validates', () => {
  const src = `context Billing @ctxx {
  boundary Invoice(invoiceId) @bb
}
actor user @aa
service Stripe @ss
worker mailer @ww
event x-done { id } @ee
user -> go() @cc @cc(2)
  --[default]--> [x-done { id }]
x-done @pp
  -> mailer -> go()`;
  const all = check(parse(src));
  assert.deepEqual(all.filter((f) => f.rule === 'unknown-annotation').map((f) => `${f.line} ${f.message.split(' ')[0]}`).sort(), ['1 @ctxx', '2 @bb', '4 @aa', '5 @ss', '6 @ww', '7 @ee', '8 @cc', '10 @pp'].sort());
  assert.equal(all.filter((f) => f.severity === 'error').length, 0);
});

test('a known annotation never reports unknown-annotation', () => {
  const { ANNOTATIONS } = require('../lib/index.js');
  const src = CMD(ANNOTATIONS.filter((n) => !['id', 'append', 'conflict', 'returns', 'position', 'awaits', 'split', 'update', 'tags', 'accept', 'link', 'trigger', 'hotspot', 'confidence', 'source', 'query'].includes(n)).map((n) => `@${n}`).join(' '));
  assert.deepEqual(findings(src, 'unknown-annotation'), []);
});

test('unchecked-namespace notes each namespace once, with its count, at its first annotation', () => {
  const src = `user -> go() @arch.op(1)
  --[default]--> [x-done { id }]
user -> stop() @front.screen @arch.slo
  --[default]--> [x-stopped { id }]
view Totals(id) = [x-done*(id)] => { n: count(x-done*(id)) } @arch.cache`;
  assert.deepEqual(findings(src, 'unchecked-namespace').map((f) => [f.severity, f.line, f.message]), [
    ['info', 1, 'not checked: arch (3 annotations); load the arch extension to check them'],
    ['info', 3, 'not checked: front (1 annotation); load the front extension to check them'],
  ]);
});

const { defineExtension, KernelError } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const extFindings = (src, extensions, profile) => check(parse(src), { extensions, profile }).filter((f) => f.tier === 'invariant');

test('a declared annotation of a loaded extension reaches its parser with the raw text as written', () => {
  const calls = [];
  const spy = defineExtension({ namespace: 'spy', version: '1.0.0', annotations: { op: { on: ['command'], parse: (raw, ctx) => { calls.push(raw); return { raw }; } } } });
  const all = check(parse(CMD('@spy.op( rps=2000 ) @example.owner(team-a)')), { extensions: [spy, example] });
  assert.deepEqual(calls, [' rps=2000 ']);
  assert.deepEqual(all.filter((f) => f.tier === 'invariant' || f.rule === 'unchecked-namespace'), []);
});

test('an undeclared annotation of a loaded extension is an error with the nearest declared name', () => {
  const [f, ...rest] = extFindings(CMD('@example.ownr(team-a)'), [example]);
  assert.deepEqual(rest, []);
  assert.deepEqual(f, { severity: 'error', rule: 'annotation-unknown', namespace: 'kernel', tier: 'invariant', message: '@example.ownr is not an annotation of example; did you mean @example.owner?', line: 1, endLine: 2, subject: { kind: 'command', name: 'go', line: 1, endLine: 2 } });
});

test('an annotation on an element kind the extension does not allow is an error', () => {
  assert.deepEqual(extFindings('boundary Cart(id) @example.owner(team-a)', [example]).map((f) => [f.rule, f.message]), [['annotation-kind', '@example.owner goes on a command or a read model, not on a boundary']]);
});

test("the extension's own report is an error at the annotation's line", () => {
  const src = 'user -> go()\n  @example.owner(Team A)\n  --[default]--> [x-done { id }]';
  assert.deepEqual(extFindings(src, [example]).map((f) => [f.severity, f.rule, f.namespace, f.tier, f.line, f.message]), [['error', 'parse', 'example', 'invariant', 2, '"Team A" is not a team; use lowercase letters, digits and -']]);
});

test('a fact on a command that shares its name with another, with no id, is ambiguous', () => {
  const src = `context Billing {
  user -> save(id) @example.owner(team-a)
    --[default]--> [item-saved { id }]
}
context Social {
  user -> save(id)
    --[default]--> [item-saved { id }]
}`;
  assert.deepEqual(extFindings(src, [example]).map((f) => [f.rule, f.line, f.message]), [['reference-ambiguous', 2, 'save names two commands, in Billing (line 2) and Social (line 6); use an id']]);
});

test('one command written in two blocks is one element, and two named policies on one event are two', () => {
  const calls = [];
  const spy = defineExtension({ namespace: 'spy', version: '1.0.0', annotations: { o: { parse: (raw, ctx) => { calls.push(raw); return true; } } } });
  const src = `alice -> save(id) @spy.o(a)
  --[default]--> [item-saved { id }]
bob -> save(id) @spy.o(b)
  --[default]--> [item-saved { id }]
policy NotifyBuyer = item-saved @spy.o(c)
  -> mailer -> go()
policy NotifySeller = item-saved
  -> mailer -> go()
user -> go()
  --[default]--> [x-done { id }]`;
  assert.deepEqual(extFindings(src, [spy]), []);
  assert.deepEqual(calls, ['a', 'b', 'c']);
});

test('the element list has one element per element, keyed as the kernel keys them', () => {
  const { ids } = require('@productline/kernel');
  const { elements } = require('../lib/rules/extensions.js');
  const m = parse(`alice -> save(id) @spy.o(a)
  --[default]--> [item-saved { id }]
bob -> save(id) @spy.o(b)
  --[default]--> [item-saved { id }]
policy NotifyBuyer = item-saved @spy.o(c)
  -> mailer -> go()
policy NotifySeller = item-saved
  -> mailer -> go()
item-saved
  -> mailer -> go()
actor Shopper @id(shopper) @my-tool.flag
event item-saved { id }`);
  const list = elements(m);
  assert.deepEqual(list.map(ids.elementKey).sort(), ['actor:#shopper', 'command:save', 'event:item-saved', 'policy:NotifyBuyer', 'policy:NotifySeller', 'policy:item-saved'].sort());
  const save = list.find((e) => e.kind === 'command');
  assert.deepEqual([save.line, save.namespaced.map((a) => a.raw)], [1, ['a', 'b']]);
  assert.deepEqual(list.find((e) => e.kind === 'actor').namespaced.map((a) => `${a.namespace}.${a.name}`), ['my-tool.flag']);
});

test('extension and kernel errors keep their severity under workshop and are not covered by @accept', () => {
  const src = 'user -> go() @example.ownr(team-a) @accept(rule=annotation-unknown, reason="x")\n  --[default]--> [x-done { id }]';
  const [f] = extFindings(src, [example], 'workshop');
  assert.equal(f.severity, 'error');
  assert.ok(!('accepted' in f));
  for (const k of ['category', 'profile', 'slice', 'docs', 'source']) assert.ok(!(k in f), k);
});

test('only namespaces with no loaded extension are noted as not checked', () => {
  const all = check(parse(CMD('@arch.op @example.owner(team-a)')), { extensions: [example] });
  assert.deepEqual(all.filter((f) => f.rule === 'unchecked-namespace').map((f) => f.message), ['not checked: arch (1 annotation); load the arch extension to check them']);
});

test('a set of extensions that cannot load throws the kernel error from check', () => {
  const future = defineExtension({ namespace: 'future', version: '1.0.0', requires: { eventline: '^9.0.0' } });
  assert.throws(() => check(parse(CMD('')), { extensions: [future] }), (e) => e instanceof KernelError && /future requires eventline \^9\.0\.0/.test(e.message));
});
