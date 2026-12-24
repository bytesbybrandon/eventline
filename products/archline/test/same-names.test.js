// Spec 009 B8 (ENGINE-CHANGES "Same names in two contexts", FR-018): read models and commands of two contexts stay apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArch, archReferences } from '../src/index.js';
import { api, view, dsl } from './support/archline.js';

const style = (mode, persistence, topology) => api.setTopology(api.setPersistence(api.setMode(api.baseline(), mode), persistence), topology);
const text = dsl('same-names.dsl');
const micro = (t = text) => api.importInto(style('request-response', 'state', 'microservices'), t, 'shop');
const warnings = (doc) => parseArch(doc.arch, archReferences(doc.draft)).diagnostics.filter((d) => d.severity === 'warn');
const loadOf = (doc, label) => view(doc).nodes.find((n) => n.label === label).load;

test('B8: an Order read model in two contexts is two boxes, each fed by its own events', () => {
  const v = view(micro());
  const orders = v.nodes.filter((n) => n.role === 'read-model');
  assert.deepEqual(orders.map((n) => [n.id, n.label]).sort(), [['el:read-model:billing.order', 'Billing.Order'], ['el:read-model:sales.order', 'Sales.Order']]);
  const feeds = (label) => v.edges.filter((e) => e.label === 'project' && e.to === orders.find((n) => n.label === label).id).map((e) => v.nodes.find((n) => n.id === e.from).label);
  assert.deepEqual(feeds('Sales.Order'), ['Sales Database']);
  assert.deepEqual(feeds('Billing.Order'), ['Billing Database']);
});

test('B8: two cancel commands keep their own events and loads', () => {
  const doc = micro();
  assert.deepEqual(doc.draft.commandEvents, { placeOrder: ['order-placed'], 'Sales.cancel': ['order-cancelled'], raiseInvoice: ['invoice-raised'], 'Billing.cancel': ['invoice-voided'] });
  assert.deepEqual(Object.fromEntries(doc.draft.services.map((s) => [s.label, s.commands])), { Sales: ['placeOrder', 'Sales.cancel'], Billing: ['raiseInvoice', 'Billing.cancel'] });
  const sales = api.lines(doc, 'C: Sales.cancel (500 rps)');
  const billing = api.lines(doc, 'C: Billing.cancel (500 rps)');
  assert.notEqual(loadOf(sales, 'Sales Service'), loadOf(sales, 'Billing Service'));
  assert.equal(loadOf(sales, 'Sales Service'), loadOf(billing, 'Billing Service'));
  assert.equal(loadOf(sales, 'Billing Service'), loadOf(billing, 'Sales Service'));
});

test('B8: Q: Order warns, listing both, and does nothing, while Q: Sales.Order applies', () => {
  const doc = micro();
  const plain = api.lines(doc, 'Q: Order (900 rps)');
  const found = warnings(plain).filter((d) => ['name-ambiguous', 'unknown-reference'].includes(d.rule));
  assert.deepEqual(found.map((d) => d.rule), ['name-ambiguous']);
  assert.match(found[0].message, /Sales\.Order/);
  assert.match(found[0].message, /Billing\.Order/);
  const qualified = api.lines(doc, 'Q: Sales.Order (900 rps)');
  assert.deepEqual(warnings(qualified).filter((d) => ['name-ambiguous', 'unknown-reference'].includes(d.rule)), []);
  assert.notEqual(loadOf(qualified, 'API Gateway'), loadOf(plain, 'API Gateway'));
});

test('B8: adding a second Order keeps the first one\'s id and position, and Sales.Order always works', () => {
  const one = text.replace(/  readmodel Order\(orderId: id\) = \[invoice-raised[^\n]*\n/, '');
  const doc = micro(one);
  const rm = view(doc).nodes.find((n) => n.role === 'read-model');
  assert.deepEqual([rm.id, rm.label], ['el:read-model:sales.order', 'Order']);
  assert.equal(api.lines(doc, 'Q: Sales.Order (900 rps)').operations.lines[0].name, 'Order');
  const both = api.update(api.move(doc, rm.id, { x: 40, y: 60 }), text, 'shop');
  assert.deepEqual(both.positions[rm.id], { x: 40, y: 60 });
  assert(view(both).nodes.some((n) => n.id === rm.id && n.label === 'Sales.Order'));
});

test('B8: a policy\'s command is looked up in its own context first', () => {
  const withVoider = text.replace('  readmodel Order(orderId: id) = [invoice-raised', '  invoice-raised { orderId }\n    -> voider -> cancel(orderId)\n\n  readmodel Order(orderId: id) = [invoice-raised');
  const { draft } = micro(withVoider);
  assert.deepEqual(draft.edges.filter((e) => e.rel === 'trigger' && e.to === 'el:worker:voider').map((e) => e.calls), [['Billing.cancel']]);
});

test('B8: a boundary\'s shard key is looked up in the command\'s context', () => {
  const box = (ctx, field) => `context ${ctx} {\n  boundary Box(${field}) @arch.shard(${field})\n\n  User -> do${ctx}(${field}: id) in Box(${field})\n    --[default]--> [${ctx.toLowerCase()}-done { ${field} }]\n}\n`;
  const { draft } = micro(`actor User { auth: session }\n\n${box('A', 'aId')}\n${box('B', 'bId')}`);
  assert.deepEqual(Object.fromEntries(draft.services.map((s) => [s.label, s.shards])), { A: ['aId'], B: ['bId'] });
});
