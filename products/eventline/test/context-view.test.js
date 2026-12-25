'use strict';

/* Spec 072: drawing a large model one context at a time, and the overview of its contexts. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lib = require('../lib');
const summary = require('../lib/summary');
const { largeText } = require('./fixtures/large-model');

const SHOP = fs.readFileSync(path.join(__dirname, 'fixtures', 'context-view', 'shop.dsl'), 'utf8');
const shop = () => lib.parse(SHOP);
const large = () => lib.parse(largeText());
const OUT = summary.OUTSIDE;

test('the large fixture has 20 contexts and 240 commands', () => {
  const m = large();
  assert.equal(summary.contextNames(m).length, 20);
  assert.equal(m.commands.length, 240);
});

test('context names are unique in first-block order, and a context is all its blocks', () => {
  const m = shop();
  assert.deepEqual(summary.contextNames(m), ['Catalog', 'Stock']);
  assert.deepEqual(summary.contextInfo(m, 'Catalog'), { description: 'What the shop sells', role: 'adapter', publishes: ['product-added'] });
  assert.deepEqual(summary.contextInfo(m, 'Stock'), { description: 'How many there are, and where', role: 'core', publishes: [] });
});

test('contextOf names the context of an element, an event, a worker, or none', () => {
  const m = shop();
  const cases = {
    countStock: 'Stock', 'Catalog.Products': 'Catalog', Products: 'Catalog', StockedProducts: 'Stock', Product: OUT,
    'product-added': 'Catalog', // recorded in Catalog, used in Stock
    'stock-alerted': 'Stock', // declared in Stock, recorded nowhere
    audited: OUT, audit: OUT, 'stock-worker': 'Stock', nothing: '',
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(summary.contextOf(m, name), want, name);
  assert.equal(summary.contextOf(lib.parse('user -> go(x)\n  --[default]--> [went { x }]'), 'go'), '');
});

test('an event belongs where it is first recorded, even when declared in another context', () => {
  const m = lib.parse(`context A {
  event thing-done { x }
}
context B {
  u -> doThing(x)
    --[default]--> [thing-done { x }]
}
context C {
  thing-done { x } -> w -> other(x)
}
context A {
  u -> again(x)
    --[default]--> [thing-done { x }]
}`);
  assert.equal(summary.contextOf(m, 'thing-done'), 'B');
});

test('an ambiguous bare name has no one context', () => {
  const m = lib.parse(`context A {
  readmodel R(x) = [a-done*(x)] => { x }
}
context B {
  readmodel R(x) = [a-done*(x)] => { x }
}`);
  assert.equal(summary.contextOf(m, 'R'), '');
  assert.equal(summary.contextOf(m, 'B.R'), 'B');
});

test('ties go from each recording context to each using one, with the outside of contexts as an end', () => {
  const m = lib.parse(`context A {
  u -> a(x)
    --[default]--> [a-done { x }]
}
context B {
  u -> b(x)
    --[default]--> [a-done { x }]
}
context C {
  readmodel R(x) = [a-done*(x)] => { x }
}
readmodel Loose(x) = [a-done*(x)] => { x }`);
  assert.deepEqual(summary.contextTies(m).map((t) => `${t.from}>${t.to}`), ['A>C', `A>${OUT}`, 'B>C', `B>${OUT}`]);
  assert.deepEqual(summary.contextTies(lib.parse('u -> a(x)\n  --[default]--> [a-done { x }]')), []);
});

test('a large model has two contexts or more and more than 60 names', () => {
  assert.equal(summary.largeModel(large()), true);
  assert.equal(summary.largeModel(shop()), false);
});

test('a diagram of one context stops on a name the model does not have, a model without contexts, or links', () => {
  const m = shop();
  const fails = (opts, code, message, kind = 'eventmodel') => assert.throws(() => lib.render(m, kind, 'svg', 'light', opts), (err) => err.code === code && err.message === message);
  fails({ context: 'Stok' }, 'UNKNOWN_CONTEXT', 'Stok is not a context of this model; did you mean Stock? Its contexts are Catalog, Stock');
  fails({ context: 'stock' }, 'UNKNOWN_CONTEXT', 'stock is not a context of this model; did you mean Stock? Its contexts are Catalog, Stock');
  fails({ context: 'Warehouse' }, 'UNKNOWN_CONTEXT', 'Warehouse is not a context of this model; its contexts are Catalog, Stock');
  fails({ context: OUT }, 'UNKNOWN_CONTEXT', `${OUT} is not a context of this model; its contexts are Catalog, Stock`, 'contextmap');
  fails({ context: 'Stock', links: true }, 'CONTEXT_LINKS', '--links cannot be used with --context yet');
  assert.throws(() => lib.render(lib.parse('u -> a(x)\n  --[default]--> [a-done { x }]'), 'eventmodel', 'svg', 'light', { context: 'A' }),
    (err) => err.code === 'NO_CONTEXTS' && err.message === 'this model has no contexts; wrap statements in context Name { ... } to draw one');
  assert.throws(() => require('../lib/diagram/board').buildBoard(m, { context: 'Nope' }), (err) => err.code === 'UNKNOWN_CONTEXT');
});

const { buildBoard } = require('../lib/diagram/board');
const ids = (board) => board.nodes.map((n) => n.id);
const node = (board, id) => board.nodes.find((n) => n.id === id);
const texts = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((x) => x[1]);

test('a board of one context draws its own statements and only what they reference', () => {
  const m = shop();
  const board = buildBoard(m, { context: 'Stock' });
  assert.deepEqual(ids(board).filter((id) => !id.startsWith('rep:')).sort(), [
    'actor:countStock', 'actor:recount', 'cmd:countStock', 'cmd:recount', 'cmd:retireProduct', 'evt:product-added', 'evt:stock-counted', 'evt:stock-recounted',
    'pol:retire-worker', 'pol:stock-worker', 'view:Products', 'view:StockedProducts',
  ]);
  assert.equal(board.context, 'Stock');
  const whole = buildBoard(m);
  for (const id of ids(board).filter((x) => !x.startsWith('rep:'))) assert.ok(ids(whole).includes(id), `${id} has the whole board's id`);
});

test('what another context states is drawn marked with that context, never as missing', () => {
  const board = buildBoard(shop(), { context: 'Stock' });
  assert.deepEqual(node(board, 'evt:product-added'), { ...node(board, 'evt:product-added'), elsewhere: true, sub: 'recorded in Catalog' });
  assert.equal(node(board, 'view:Products').sub, 'in Catalog');
  assert.equal(node(board, 'view:Products').elsewhere, true);
  assert.equal(node(board, 'cmd:retireProduct').sub, 'in Catalog');
  assert.deepEqual(node(board, 'cmd:recount').checks, ['product-retired (recorded in Catalog)']);
  assert.ok(!node(board, 'evt:product-retired'), 'an on fact with no box stays a note');
  const svg = lib.render(shop(), 'eventmodel', 'svg', 'light', { context: 'Stock' });
  const words = texts(svg);
  assert.ok(words.includes('Shop · event model · Stock'));
  assert.ok(words.includes('stated in another context'));
  for (const w of words) assert.ok(!/^(assumed|not declared|not modeled)$|repeat · (assumed|not declared|not modeled)/.test(w), w);
  assert.match(svg, /<title id="t">Shop event model · Stock<\/title>/);
  assert.ok(!texts(lib.render(shop(), 'eventmodel')).includes('stated in another context'), 'the whole board has no such legend item');
});

test('an element outside any context is marked so on a board of one context', () => {
  const m = lib.parse(`readmodel Loose(x) = [a-done*(x)] => { x }
u -> a(x)
  --[default]--> [a-done { x }]
context B {
  u -> b(x) from [Loose(x)]
    --[default]--> [b-done { x }]
  readmodel Seen(x) = [a-done*(x)] => { x }
}`);
  const board = buildBoard(m, { context: 'B' });
  assert.equal(node(board, 'view:Loose').sub, 'outside any context');
  assert.equal(node(board, 'evt:a-done').sub, 'recorded outside any context');
});

test('a board of one context leaves the model as it was and never serves the whole board', () => {
  const m = shop();
  const before = JSON.stringify(m.toJSON());
  const whole = buildBoard(m);
  for (const showUnused of [true, false]) {
    const one = buildBoard(m, { context: 'Stock', showUnused });
    assert.notEqual(one, buildBoard(m, { showUnused }));
    assert.equal(one.context, 'Stock');
    assert.ok(!ids(one).includes('cmd:addProduct'));
  }
  assert.equal(buildBoard(m), whole);
  assert.equal(JSON.stringify(m.toJSON()), before);
});

test('one context of the large model has no foreign event drawn as assumed', () => {
  for (const context of ['Stock', 'Messages', 'Customers']) {
    const board = buildBoard(large(), { context });
    assert.ok(!board.nodes.some((n) => n.assumed || n.declared === false), context);
  }
});

test('SC-001: one context of the large model draws in a fifth of the whole board\'s time and a tenth of its width', () => {
  const text = largeText();
  const width = (svg) => Number(/width="(\d+)/.exec(svg)[1]);
  const run = (opts) => {
    lib.render(lib.parse(text), 'eventmodel', 'svg', 'light', opts); // warm-up
    const times = [];
    let svg;
    for (let i = 0; i < 9; i++) {
      const m = lib.parse(text); // a fresh model each time: a second render of one model comes from the board cache
      const t = process.hrtime.bigint();
      svg = lib.render(m, 'eventmodel', 'svg', 'light', opts);
      times.push(Number(process.hrtime.bigint() - t));
    }
    return { ms: times.sort((a, b) => a - b)[4] / 1e6, width: width(svg) };
  };
  const whole = run({});
  for (const context of ['Stock', 'Messages', 'Customers']) {
    const one = run({ context });
    assert.ok(one.ms <= whole.ms / 5, `${context}: ${one.ms} ms against ${whole.ms} ms`);
    assert.ok(one.width <= whole.width / 10, `${context}: ${one.width} px against ${whole.width} px`);
  }
});
