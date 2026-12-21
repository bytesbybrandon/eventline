'use strict';

/* Optional stable ids with @id(...) on every element (issue #154, specs/043-stable-ids). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check } = require('../lib');

const json = (text) => JSON.parse(JSON.stringify(parse(text).toJSON()));
const ID_RULES = ['duplicate-id', 'id-conflict', 'id-coverage'];
const found = (text, profile) => check(parse(text), { profile }).filter((f) => ID_RULES.includes(f.rule)).map((f) => [f.rule, f.severity, f.line, f.message]);
const fails = (text, message, line) => assert.throws(() => parse(text), (e) => e.message.includes(message) && (line === undefined || e.line === line), `${text}\nexpected: ${message}`);
const BAD = (raw) => `"${raw}" is not an id; use lowercase letters, digits and -, starting with a letter, at most 64 characters`;
const EVENT_ID = (name) => `An event's id goes on its declaration: event ${name} { ... } @id(...)`;
const VIEW_ID = (name) => `A read model's id goes on its definition: view ${name}(...) = ... @id(...)`;

const EXAMPLE = `context Billing @id(billing) {
  boundary Invoice(invoiceId) @id(invoice)

  Customer -> payInvoice(invoiceId) in Invoice(invoiceId) @id(pay-invoice)
    --[default]--> [invoice-paid { invoiceId }]
}

actor Customer { auth: session } @id(customer)
service Stripe @id(stripe)

event invoice-paid { invoiceId, amount } @id(invoice-paid)

view OpenInvoices(accountId) = [invoice-paid] => { invoiceId } @id(open-invoices)

policy NotifyOnPayment = invoice-paid @id(notify-on-payment)
  -> notification-worker -> sendReceipt(invoiceId)

from [OpenInvoices] @id(chase-open-invoices) -> reminder-worker -> sendReminder(invoiceId)
`;

test('US1: the issue example parses with every id on its element', () => {
  const m = json(EXAMPLE);
  assert.equal(m.contexts[0].id, 'billing');
  assert.equal(m.boundaries[0].id, 'invoice');
  assert.equal(m.commands[0].id, 'pay-invoice');
  assert.equal(m.actors[0].id, 'customer');
  assert.equal(m.services[0].id, 'stripe');
  assert.equal(m.events.find((e) => e.name === 'invoice-paid').declared.id, 'invoice-paid');
  assert.equal(m.views[0].id, 'open-invoices');
  assert.deepEqual(m.policies.map((p) => p.id), ['notify-on-payment', 'chase-open-invoices']);
  const anns = [...m.commands, ...m.views, ...m.boundaries, ...m.policies, ...m.actors, ...m.services, ...m.contexts].map((x) => x.annotations || {});
  assert.ok(anns.every((a) => !('id' in a)));
  assert.deepEqual(found(EXAMPLE, 'eventmodeling'), []);
});

test('US1: actors, services and contexts keep other annotations; id: attributes stay attributes', () => {
  const m = json('actor Customer { id: x } @note("pays")\nservice Mailer @note("sends")\ncontext Billing @note("money") {\n  id: y\n}\n');
  assert.deepEqual(m.actors[0].annotations.note, { _: ['pays'] });
  assert.equal(m.actors[0].attributes.id, 'x');
  assert.equal(m.actors[0].id, undefined);
  assert.deepEqual(m.services[0].annotations.note, { _: ['sends'] });
  assert.deepEqual(m.contexts[0].annotations.note, { _: ['money'] });
  assert.equal(m.contexts[0].attrs.id, 'y');
  assert.equal(m.contexts[0].id, undefined);
});

test('US1: a bare event declaration and a read-model start take annotations', () => {
  const m = json('event order-placed @id(order-placed)\nview V(id) = [order-placed] => { id }\nfrom [V] @id(chase) @note("n") -> w -> go()\n');
  assert.equal(m.events.find((e) => e.name === 'order-placed').declared.id, 'order-placed');
  assert.equal(m.policies[0].id, 'chase');
  assert.deepEqual(m.policies[0].notes, ['n']);
  const named = json('view V(id) = [order-placed] => { id }\npolicy P = from [V] @id(p) -> w -> go()\n');
  assert.equal(named.policies[0].id, 'p');
});

test('US1: an element without @id gains no key', () => {
  const m = json('actor A { auth: x }\nservice S\ncontext C {\n  a -> go(id)\n    --[default]--> [gone { id }]\n}\nevent gone { id }\n');
  assert.equal('annotations' in m.actors[0], false);
  assert.equal('annotations' in m.services[0], false);
  assert.equal('annotations' in m.contexts[0], false);
  for (const x of [...m.actors, ...m.services, ...m.contexts, ...m.commands]) assert.equal('id' in x, false);
  assert.equal('id' in m.events.find((e) => e.name === 'gone').declared, false);
});

test('US1: no example gains an id or annotations on actors, services and contexts', () => {
  for (const dir of ['examples', 'site/examples']) {
    for (const f of fs.readdirSync(path.join(__dirname, '..', dir)).filter((n) => n.endsWith('.dsl'))) {
      const m = json(fs.readFileSync(path.join(__dirname, '..', dir, f), 'utf8'));
      const all = [...m.commands, ...m.views, ...m.boundaries, ...m.policies, ...m.actors, ...m.services, ...m.contexts, ...m.events.map((e) => e.declared || {})];
      assert.ok(all.every((x) => !('id' in x)), `${dir}/${f}`);
      assert.ok([...m.actors, ...m.services, ...m.contexts].every((x) => !('annotations' in x)), `${dir}/${f}`);
    }
  }
});

test('US2: a malformed id is a parse error at the element line', () => {
  for (const [ann, msg] of [
    ['@id(Pay Invoice)', BAD('Pay Invoice')],
    ['@id("Pay Invoice")', BAD('Pay Invoice')],
    ['@id(1st)', BAD('1st')],
    ['@id(pay_invoice)', BAD('pay_invoice')],
    [`@id(a${'b'.repeat(64)})`, BAD(`a${'b'.repeat(64)}`)],
    ['@id(a, b)', BAD('a, b')],
    ['@id(key=a)', BAD('key=a')],
    ['@id<a>', 'Write the id in parentheses, as @id(a)'],
    ['@id()', '@id needs a value, as in @id(pay-invoice)'],
    ['@id', '@id needs a value, as in @id(pay-invoice)'],
  ]) {
    fails(`\nuser -> place(id) ${ann}\n  --[default]--> [order-placed { id }]\n`, msg, 2);
    fails(`\nactor Customer ${ann}\n`, msg, 2);
    fails(`\ncontext Billing ${ann} {\n}\n`, msg, 2);
  }
  assert.equal(json(`actor A @id(a${'b'.repeat(63)})`).actors[0].id.length, 64);
  assert.equal(json('actor A @id("pay-invoice")').actors[0].id, 'pay-invoice');
});

test('US2: @id written twice on one block is a parse error', () => {
  fails('user -> place(id) @id(a) @id(a)\n  --[default]--> [order-placed { id }]\n', 'Write the id once as @id(name); @id is written more than once', 1);
  fails('service S @id(a) @id(b)\n', '@id is written more than once', 1);
});

test('US2: @id on an emission, fact, source or scenario step is a parse error for that position', () => {
  const cases = [
    ['user -> place(id)\n  --[default]--> [order-placed { id } @id(x)]\n', EVENT_ID('order-placed')],
    ['user -> place(id)\n  --[default]--> [order-placed { id }]\n  --[always]--> [order-logged { id } @id(x)]\n', EVENT_ID('order-logged')],
    ['order-placed { id } -> w -> [order-shipped { id } @id(x)]\n', EVENT_ID('order-shipped')],
    ['user -> place(id) on [order-placed @id(x)]\n  --[default]--> [order-placed { id }]\n', EVENT_ID('order-placed')],
    ['view V(id) = [order-placed @id(x)] => { id }\n', 'An id goes where order-placed is declared, not where a read model reads it'],
    ['view V(id) = [order-placed] => { id }\nuser -> place(id) from [V @id(x)]\n  --[default]--> [order-placed { id }]\n', VIEW_ID('V')],
    ['view V(id) = [order-placed] => { id }\nfrom [V @id(x)] -> w -> go()\n', VIEW_ID('V')],
    ['view V(id) = [order-placed] => { id }\norder-placed from [V @id(x)] -> w -> go()\n', VIEW_ID('V')],
    ['user -> place(id)\n  --[default]--> [order-placed { id }]\nscenario "s" {\n  given [order-placed { id: 1 } @id(x)]\n  when place(id: 2)\n  then [order-placed { id: 2 }]\n}\n', EVENT_ID('order-placed')],
    ['user -> place(id)\n  --[default]--> [order-placed { id }]\nscenario "s" {\n  when place(id: 2)\n  then [order-placed { id: 2 } @id(x)]\n}\n', EVENT_ID('order-placed')],
  ];
  for (const [text, msg] of cases) {
    fails(text, msg);
    parse(text.replace(/ @id\(x\)/, ''));
  }
});

const F1 = 'user -> payInvoice(id) @id(pay-invoice)\n  --[default]--> [invoice-paid { id }]\npolicy PayLater = invoice-paid @id(pay-invoice) -> w -> remind(id)\n';
const F3 = 'user -> payInvoice(id) @id(pay-invoice)\n  --[default]--> [invoice-paid { id }]\nadmin -> payInvoice(id) @id(pay)\n  --[default]--> [invoice-paid { id }]\n';
const F2 = F3.replace('@id(pay)\n', '@id(pay-invoice)\n');
const F4 = F3.replace(' @id(pay)\n', '\n');
const F5 = 'context Billing {\n  user -> payInvoice(id) @id(pay)\n    --[default]--> [invoice-paid { id }]\n}\ncontext Refunds {\n  user -> payInvoice(id) @id(pay)\n    --[default]--> [invoice-paid { id }]\n}\n';
const F6 = 'actor Customer @id(c)\nactor customer @id(d)\n';
const F7 = ['place', 'pay', 'cancel', 'ship', 'refund'].map((n) => `user -> ${n}(id)${n === 'place' || n === 'pay' ? ` @id(${n}-order)` : ''} --[default]--> [${n}-done { id }]`).join('\n') + '\n';

test('US3: duplicate-id and id-conflict on the fixtures', () => {
  assert.deepEqual(found(F1), [['duplicate-id', 'error', 3, 'id pay-invoice is used by command payInvoice (line 1) and policy PayLater (line 3)']]);
  assert.deepEqual(found(F2), []);
  assert.deepEqual(found(F3), [['id-conflict', 'error', 3, 'command payInvoice has two ids: pay-invoice (line 1) and pay (line 3)']]);
  assert.deepEqual(found(F4), []);
  assert.equal(json(F4).commands[0].id, 'pay-invoice');
  assert.equal('id' in json(F4).commands[1], false);
  assert.deepEqual(found(F5), [['duplicate-id', 'error', 6, 'id pay is used by command payInvoice (line 2) and command payInvoice (line 6)']]);
  assert.deepEqual(found(F6), [['id-conflict', 'error', 2, 'actor Customer has two ids: c (line 1) and d (line 2)']]);
});

test('US3: three users, unnamed policies and three ids', () => {
  const three = 'boundary B(id) @id(x)\nservice S @id(x)\norder-placed { id } @id(x) -> w -> go(id)\n';
  assert.deepEqual(found(three), [['duplicate-id', 'error', 2, 'id x is used by boundary B (line 1), service S (line 2) and policy on "order-placed" (line 3)']]);
  // #51: a boundary is declared once per scope, so the id-conflict case is a command written in four blocks.
  const ids = ['a', 'b', 'a', 'c'].map((id) => `user -> go(x) @id(${id})\n  --[default]--> [gone { x }]\n`).join('');
  assert.deepEqual(found(ids), [['id-conflict', 'error', 3, 'command go has 3 ids: a (line 1), b (line 3) and c (line 7)']]);
});

test('US3: contexts written twice are one element; a read model is defined once per scope (#51); boundaries and read models are scoped by context', () => {
  assert.throws(() => parse('view V(x) = [e] => { x } @id(v)\nview V(x) = [e] => { x } @id(v)\n'), /read model V is defined twice at the top level/);
  assert.deepEqual(found('context A @id(a) {\n}\ncontext A @id(a) {\n}\n'), []);
  assert.deepEqual(found('context A @id(a) {\n}\ncontext A @id(b) {\n}\n'), [['id-conflict', 'error', 3, 'context A has two ids: a (line 1) and b (line 3)']]);
  assert.deepEqual(found('user -> go(x) @id(v)\n  --[default]--> [gone { x }]\nuser -> go(x) @id(w)\n  --[default]--> [gone { x }]\n'), [['id-conflict', 'error', 3, 'command go has two ids: v (line 1) and w (line 3)']]);
  assert.deepEqual(found('context A {\n  boundary B(id) @id(b)\n}\ncontext C {\n  boundary B(id) @id(b)\n}\n'), [['duplicate-id', 'error', 5, 'id b is used by boundary B (line 2) and boundary B (line 5)']]);
});

test('US3: a model with a shared id draws exactly as it does without ids', () => {
  const { render } = require('../lib/diagram');
  const plain = F1.replace(/ @id\([a-z-]+\)/g, '');
  for (const kind of ['eventmodel', 'containers']) for (const format of ['svg', 'mermaid']) assert.equal(render(parse(F1), kind, format), render(parse(plain), kind, format));
});

test('US4: id-coverage counts elements without an id under the guideline profiles only', () => {
  const msg = [['id-coverage', 'info', 3, '3 of 5 commands have no id, starting with command cancel (line 3)']];
  assert.deepEqual(found(F7), []);
  for (const p of ['eventmodeling', 'slicerm', 'workshop']) assert.deepEqual(found(F7, p), msg, p);
  const four = F7.replace(/cancel\(id\)/, 'cancel(id) @id(c)').replace(/ship\(id\)/, 'ship(id) @id(s)');
  assert.deepEqual(found(four, 'eventmodeling'), [['id-coverage', 'info', 5, '1 of 5 commands has no id, starting with command refund (line 5)']]);
  assert.deepEqual(found(F7.replace(/ @id\([a-z-]+\)/g, ''), 'eventmodeling'), []);
  assert.deepEqual(found('actor A @id(a)\nactor B @id(b)\nservice S\n', 'eventmodeling'), []);
});

test('US4: id-coverage counts declared events only and blocks of one element once', () => {
  assert.deepEqual(found('event a-done { id } @id(a)\nuser -> go(id) @id(go) --[default]--> [a-done { id }, b-done { id }]\n', 'eventmodeling'), []);
  assert.deepEqual(found(F4, 'eventmodeling'), []);
});

test('Edge: @confidence on a read-model start is now reported by confidence-placement', () => {
  const f = check(parse('view V(id) = [order-placed] => { id }\nfrom [V] @confidence(level="low") -> w -> go()\n')).filter((x) => x.rule === 'confidence-placement');
  assert.deepEqual(f.map((x) => x.line), [2]);
});
