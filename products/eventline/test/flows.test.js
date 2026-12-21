'use strict';
/* Flows: flow Name "description" { step, ... } (#34, specs/054-flows). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, check, render, linkMap, flowPaths } = require('../lib');
const { load } = require('../lib/folder');
const { sourceRanges } = require('../lib/diagram/links');
const { BUILDERS } = require('../lib/diagram/system');

const root = path.join(__dirname, '..');
const fixture = path.join(__dirname, 'fixtures', 'flows');
const bin = path.join(root, 'bin', 'eventline-axi');
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8' });
const temp = (text) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'flows-')), 'm.dsl');
  fs.writeFileSync(file, text);
  return file;
};
const json = (x) => JSON.parse(JSON.stringify(x));
const err = (text) => { try { parse(text); } catch (e) { return [e.message.replace(/ \(line \d+\)$/, ''), e.line]; } return null; };
const flowFindings = (m) => check(m).filter((f) => f.rule.startsWith('flow-')).map((f) => [f.rule, f.severity, f.message, f.line]);
const gaps = (text) => flowFindings(parse(text)).filter((f) => f[0] === 'flow-gap').map((f) => f[2]);
const CMD = (actor, name, event, extra = '') => `${actor} -> ${name}(id)${extra}\n  -[default]-> [${event} { id }]\n`;

/* ------------------------------------------------------------ the statement */

test('a flow: name, optional description, { on the next line, comments, trailing comma, a line per step', () => {
  const m = parse('flow Buy "A \\"good\\" buy"\n{\n  go, // first\n  /* then */ stop,\n}\nflow Plain { one }\n');
  assert.deepEqual(json(m.flows), [
    { name: 'Buy', description: 'A "good" buy', steps: [{ name: 'go', kind: null, context: null, line: 3 }, { name: 'stop', kind: null, context: null, line: 4 }], line: 1, endLine: 5 },
    { name: 'Plain', description: null, steps: [{ name: 'one', kind: null, context: null, line: 6 }], line: 6, endLine: 6 },
  ]);
});

test('flow parse errors: no steps, a repeated name, inside a context, flow from { a }, a missing comma', () => {
  assert.deepEqual(err('flow X {}'), ['flow X names no steps; write flow X { first, second }', 1]);
  assert.deepEqual(err('flow X { , }'), ['flow X names no steps; write flow X { first, second }', 1]);
  assert.deepEqual(err('flow X { a }\nflow X { b }'), ['flow X is declared twice (first on line 1); a flow name is unique across the model', 2]);
  assert.deepEqual(err('context C {\n  flow X { a }\n}'), ['A flow goes at the top level, outside any context', 2]);
  assert.match(err('flow from { a }')[0], /^Unexpected "flow"\. A statement starts with .* or "flow Name \{ step, step \}"$/);
  assert.match(err('flow X { a b }')[0], /^Expected "," or "\}" after a flow step/);
});

test('every other flow keeps its meaning: a policy on an event named flow', () => {
  for (const text of ['flow -> w -> c()', 'flow { id } -> w -> c(id)', 'flow --[g]--> w -> c()', 'flow -[g]-> w -> c()', 'flow @note("x") -> w -> c()', 'view V(id) = [x-done*(id)] => { id }\nflow from [V] -> w -> c()', 'flow\n  -> w -> c()']) {
    const m = parse(text);
    assert.equal(m.flows.length, 0, text);
    assert.deepEqual(m.policies.map((p) => p.trigger.event), ['flow'], text);
  }
  assert.equal(parse('flow -> go()\n  --[default]--> [x-done { id }]').commands[0].actor, 'flow');
});

test('toJSON has a flows key only when the model has a flow', () => {
  assert.equal('flows' in parse('user -> go()\n  -[default]-> [x-done]').toJSON(), false);
  assert.deepEqual(Object.keys(parse('flow X { a }').toJSON().flows[0].steps[0]), ['name', 'kind', 'context', 'line']);
});

/* ------------------------------------------------------------ resolving steps */

test('steps resolve model-wide: commands across blocks, read models, named policies and commands only a policy runs', () => {
  const m = parse([
    'context A {', CMD('u', 'go', 'gone'), CMD('u', 'go', 'gone-again'), '  view V(id) = [gone*(id)] => { id }', '  policy P = gone { id } -> w -> later(id)', '}',
    'flow F { go, V, P, later }',
  ].join('\n'));
  assert.deepEqual(m.flows[0].steps.map((s) => [s.kind, s.context]), [['command', 'A'], ['view', 'A'], ['policy', 'A'], ['command', 'A']]);
});

test('a name in two contexts, a command and a read model with one name, or a command two contexts run, is ambiguous', () => {
  const two = parse(['context A {', CMD('u', 'go', 'a-done'), '}', 'context B {', CMD('u', 'go', 'b-done'), '}', 'flow F { go }'].join('\n'));
  assert.deepEqual(flowFindings(two), [['flow-step', 'error', 'flow F: step go is ambiguous: command A.go, command B.go; write the step with its context', 11]]);
  const kinds = parse(`${CMD('u', 'Cart', 'x-done')}view Cart(id) = [x-done*(id)] => { id }\nflow F { Cart }`);
  assert.deepEqual(flowFindings(kinds).map((f) => f[2]), ['flow F: step Cart is ambiguous: command Cart at the top level, read model Cart at the top level']);
  const runners = parse('context A {\n  a-done { id } -> w -> mail(id)\n}\ncontext B {\n  b-done { id } -> w -> mail(id)\n}\nflow F { mail }');
  assert.equal(runners.flows[0].steps[0].kind, null);
  assert.match(flowFindings(runners)[0][2], /step mail is ambiguous: command A.mail, command B.mail; write the step with its context/);
});

test('an unknown step is an error with the nearest name, and no gap is checked beside it', () => {
  const m = parse(`${CMD('u', 'pay', 'paid')}paid { id } -> w -> ship(id)\nflow F { pay, shp, ship }`);
  assert.deepEqual(flowFindings(m), [['flow-step', 'error', 'flow F: step shp is not a command, read model or named policy; did you mean ship?', 4]]);
  assert.deepEqual(flowFindings(parse('flow F { zzzzzz }')).map((f) => f[2]), ['flow F: step zzzzzz is not a command, read model or named policy']);
});

/* ------------------------------------------------------------ connections, cell by cell (spec FR-005) */

const cells = [
  ['command -> command through on [...]', `${CMD('u', 'a', 'a-done')}${CMD('u', 'b', 'b-done', '\n  on [a-done(id)]')}`, 'a, b', true],
  ['command -> command through a read model it reads', `${CMD('u', 'a', 'a-done')}view V(id) = [a-done*(id)] => { id }\n${CMD('u', 'b', 'b-done', '\n  from [V(id)]')}`, 'a, b', true],
  ['command -> command through a policy on its event', `${CMD('u', 'a', 'a-done')}a-done { id } -> w -> b(id)\n${CMD('w', 'b', 'b-done')}`, 'a, b', true],
  ['command -> command through a policy reading a read model it feeds', `${CMD('u', 'a', 'a-done')}view V(id) = [a-done*(id)] => { id }\nfrom [V] -> w -> b(id)\n${CMD('w', 'b', 'b-done')}`, 'a, b', true],
  ['command -> command through a policy on another event that reads a read model it feeds', `${CMD('u', 'a', 'a-done')}view V(id) = [a-done*(id)] => { id }\nother-done { id } from [V] -> w -> b(id)\n${CMD('w', 'b', 'b-done')}`, 'a, b', true],
  ['command -> command through an always edge', `u -> a(id)\n  --[always]--> [a-tried { id }]\n  --[default]--> [a-done { id }]\n${CMD('u', 'b', 'b-done', '\n  on [a-tried(id)]')}`, 'a, b', true],
  ['command -> command with nothing between', `${CMD('u', 'a', 'a-done')}${CMD('u', 'b', 'b-done')}`, 'a, b', false],
  ['command -> read model it feeds', `${CMD('u', 'a', 'a-done')}view V(id) = [a-done*(id)] => { id }`, 'a, V', true],
  ['command -> policy on its event', `${CMD('u', 'a', 'a-done')}policy P = a-done { id } -> w -> [p-done { id }]`, 'a, P', true],
  ['command -> policy reading a read model it feeds', `${CMD('u', 'a', 'a-done')}view V(id) = [a-done*(id)] => { id }\npolicy P = from [V] -> w -> [p-done { id }]`, 'a, P', true],
  ['command -> timer policy reading a read model it feeds', `${CMD('u', 'a', 'a-done')}view V(id) = [a-done*(id)] => { id }\npolicy P = every 5 minutes from [V] -> w -> [p-done { id }]`, 'a, P', true],
  ['read model -> command that reads it', `view V(id) = [x-done*(id)] => { id }\n${CMD('u', 'b', 'b-done', '\n  from [V(id)]')}`, 'V, b', true],
  ['read model -> command through an automation from it', `view V(id) = [x-done*(id)] => { id }\nfrom [V] -> w -> b(id)\n${CMD('w', 'b', 'b-done')}`, 'V, b', true],
  ['read model -> read model, always a gap', 'view V(id) = [x-done*(id)] => { id }\nview W(id) = [x-done*(id)] => { id }', 'V, W', false],
  ['read model -> policy that reads it', 'view V(id) = [x-done*(id)] => { id }\npolicy P = from [V] -> w -> [p-done { id }]', 'V, P', true],
  ['policy -> command it runs', `policy P = x-done { id } -> w -> b(id)\n${CMD('w', 'b', 'b-done')}`, 'P, b', true],
  ['policy -> command that reads an event it records', `policy P = x-done { id } -> w -> [p-done { id }]\n${CMD('u', 'b', 'b-done', '\n  on [p-done(id)]')}`, 'P, b', true],
  ['policy -> read model fed by an event it records', 'policy P = x-done { id } -> w -> [p-done { id }]\nview V(id) = [p-done*(id)] => { id }', 'P, V', true],
  ['policy -> policy on an event it records', 'policy P = x-done { id } -> [p-done { id }]\npolicy Q = p-done { id } -> w -> [q-done { id }]', 'P, Q', true],
  ['policy -> command it does not run', `policy P = x-done { id } -> w -> other(id)\n${CMD('u', 'b', 'b-done')}`, 'P, b', false],
];

for (const [name, model, steps, connected] of cells) {
  test(`connects: ${name}`, () => {
    assert.deepEqual(gaps(`${model}\nflow F { ${steps} }`).length, connected ? 0 : 1);
  });
}

test('a gap says "nothing connects A to B", or "nothing triggers B" when nothing in the model leads to B, once per pair', () => {
  assert.deepEqual(gaps(`${CMD('u', 'a', 'a-done')}${CMD('u', 'b', 'b-done')}flow F { a, b }`), ['flow F: nothing connects a to b']);
  assert.deepEqual(gaps(`${CMD('u', 'a', 'a-done')}view V(id) = [ghost*(id)] => { id }\nflow F { a, V }`), ['flow F: nothing triggers V']);
  assert.deepEqual(gaps(`${CMD('u', 'a', 'a-done')}policy P = ghost { id } -> w -> [p-done { id }]\nflow F { a, P }`), ['flow F: nothing triggers P']);
  const f = flowFindings(parse(`${CMD('u', 'a', 'a-done')}${CMD('u', 'b', 'b-done')}flow F {\n  a,\n  b,\n}`));
  assert.deepEqual(f, [['flow-gap', 'warn', 'flow F: nothing connects a to b', 7]]);
});

test('a command only a policy runs connects only through the policy that runs it, and leads to nothing', () => {
  const text = `${CMD('u', 'a', 'a-done')}a-done { id } -> w -> mail(id)\n`;
  assert.deepEqual(gaps(`${text}flow F { a, mail }`), []);
  assert.deepEqual(gaps(`${text}${CMD('u', 'b', 'b-done')}flow F { a, mail, b }`), ['flow F: nothing connects mail to b']);
});

/* ------------------------------------------------------------ the folder fixture */

test('the folder fixture: five steps across two contexts and two files, no finding (SC-001)', () => {
  const m = load(fixture).model;
  assert.deepEqual(m.flows[0].steps.map((s) => `${s.name}:${s.kind}:${s.context}`), ['addItem:command:Shop', 'checkout:command:Shop', 'ChargeOrders:policy:Billing', 'chargeCard:command:Billing', 'sendReceipt:command:Billing']);
  assert.deepEqual(flowFindings(m), []);
  const r = run('validate', fixture);
  assert.doesNotMatch(r.stdout, /flow-/);
});

test('the folder fixture without the read checkout reads: one gap, at the checkout step in orders.dsl (line 20 once the read is gone)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flows-'));
  for (const f of ['orders.dsl', 'billing.dsl']) fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(fixture, f), 'utf8'));
  const orders = path.join(dir, 'orders.dsl');
  fs.writeFileSync(orders, fs.readFileSync(orders, 'utf8').replace('    from [Cart(cartId)]\n', ''));
  const r = run('validate', dir, '-f', 'json');
  const found = JSON.parse(r.stdout).filter((i) => i.rule.startsWith('flow-'));
  assert.deepEqual(found.map((i) => [i.rule, i.message, i.source.file, i.source.line]), [['flow-gap', 'flow PlaceOrder: nothing connects addItem to checkout', 'orders.dsl', 20]]);
});

test('the folder fixture without the policy between checkout and chargeCard: exactly one gap (SC-001)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flows-'));
  for (const f of ['orders.dsl', 'billing.dsl']) fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(fixture, f), 'utf8'));
  const billing = path.join(dir, 'billing.dsl');
  const orders = path.join(dir, 'orders.dsl');
  fs.writeFileSync(billing, fs.readFileSync(billing, 'utf8').replace(/ {2}policy ChargeOrders = [^\n]*\n/, ''));
  fs.writeFileSync(orders, fs.readFileSync(orders, 'utf8').replace(/ {4}ChargeOrders,\n/, ''));
  const r = run('validate', dir, '-f', 'json');
  const found = JSON.parse(r.stdout).filter((i) => i.rule.startsWith('flow-'));
  assert.deepEqual(found.map((i) => [i.rule, i.message, i.source.file]), [['flow-gap', 'flow PlaceOrder: nothing connects checkout to chargeCard', 'orders.dsl']]);
  assert.equal(found[0].source.line, fs.readFileSync(orders, 'utf8').split('\n').findIndex((l) => /^\s+chargeCard,/.test(l)) + 1);
});

/* ------------------------------------------------------------ outputs */

test('parse prints a flows table last, steps joined with →, and parse -f json lists the flows', () => {
  const out = run('parse', fixture).stdout;
  assert.match(out, /flows\[1\]\{name,steps,description\}:\n {2}PlaceOrder,addItem → checkout → ChargeOrders → chargeCard → sendReceipt,A customer buys what is in their cart\n*$/);
  const j = JSON.parse(run('parse', fixture, '-f', 'json').stdout);
  assert.equal(j.flows[0].steps[2].kind, 'policy');
  assert.doesNotMatch(run('parse', path.join(root, 'examples', 'billing.dsl')).stdout, /flows/);
});

test('the formatter keeps a flow and lays it out like any brace block', () => {
  const { format } = require('../lib/format');
  const r = format('flow F "d"\n{\na,\n      b, // c\n}\n');
  assert.equal(r.error, null);
  assert.equal(r.text, 'flow F "d"\n  {\n    a,\n    b, // c\n  }\n');
  assert.equal(run('format', fixture, '--check').status, 0);
});

/* ------------------------------------------------------------ the flow diagram and its links */

const shop = () => load(fixture).model;

test('the flow diagram: a row per flow, a box per step with its context, arrows only where steps connect', () => {
  const m = parse(`${CMD('u', 'a', 'a-done')}${CMD('u', 'b', 'b-done', '\n  on [a-done(id)]')}${CMD('u', 'c', 'c-done')}flow F "desc" { a, b, c, nope }\nflow G { b }`);
  const g = BUILDERS.flow(m);
  assert.deepEqual(g.groups, [{ id: 'flow:F', label: 'F · desc', members: ['flow:F:1', 'flow:F:2', 'flow:F:3', 'flow:F:4'] }, { id: 'flow:G', label: 'G', members: ['flow:G:1'] }]);
  assert.deepEqual(g.nodes.map((n) => [n.id, n.sub, n.kind]), [['flow:F:1', 'command', 'process'], ['flow:F:2', 'command', 'process'], ['flow:F:3', 'command', 'process'], ['flow:F:4', 'unresolved', 'external'], ['flow:G:1', 'command', 'process']]);
  assert.deepEqual(g.edges, [{ from: 'flow:F:1', to: 'flow:F:2', label: 'a-done', style: 'solid' }]);
  assert.equal(BUILDERS.flow(shop()).nodes[2].sub, 'policy · Billing');
});

test('an arrow with several connectors lists them sorted and cuts past three with +N', () => {
  const m = parse(`u -> a(id)\n  -[x]-> [e4 { id }]\n  -[y]-> [e3 { id }]\n  -[z]-> [e2 { id }]\n  -[default]-> [e1 { id }]\n${CMD('u', 'b', 'b-done', '\n  on [e1(id), e2(id), e3(id), e4(id)]')}flow F { a, b }`);
  assert.equal(BUILDERS.flow(m).edges[0].label, 'e1, e2, e3 +1');
});

test('no flow: NO_FLOWS, the diagrams command skips it, and every format renders a flow', () => {
  const plain = parse(CMD('u', 'a', 'a-done'));
  assert.throws(() => render(plain, 'flow'), (e) => e.code === 'NO_FLOWS' && e.message === 'No flows declared. Write "flow Name { first, second }" to get a flow diagram.');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'flows-'));
  const r = run('diagrams', path.join(root, 'examples', 'billing.dsl'), '-o', out);
  assert.match(r.stderr, /skipped flow: No flows declared\./);
  const m = shop();
  assert.match(render(m, 'flow', 'svg'), /^<svg[\s\S]*PlaceOrder[\s\S]*<\/svg>\s*$/);
  assert.match(render(m, 'flow', 'mermaid'), /^flowchart LR[\s\S]*n0 -->\|"item-added"\| n1/);
  assert.match(render(m, 'flow', 'dot'), /^digraph/);
});

test('links: a flow box opens its step on the board, a board step opens its first flow row, and says when several flows hold it', () => {
  const m = parse(`${CMD('u', 'a', 'a-done')}a-done { id } -> w -> b(id)\n${CMD('w', 'b', 'b-done')}flow F { a, b }\nflow G { b }`);
  const l = linkMap(m);
  assert.deepEqual(l.flow['flow:F:2'].map((t) => [t.diagram, t.node]), [['eventmodel', 'cmd:b']]);
  assert.deepEqual(l.eventmodel['cmd:a'].filter((t) => t.diagram === 'flow').map((t) => [t.node, t.label]), [['flow:F:1', 'flow F']]);
  assert.deepEqual(l.eventmodel['cmd:b'].filter((t) => t.diagram === 'flow').map((t) => [t.node, t.label]), [['flow:F:2', 'flow F (first of 2 flows)']]);
  assert.match(render(m, 'eventmodel', 'svg', 'light', { links: true }), /Open flow F \(first of 2 flows\)/);
  assert.deepEqual([...sourceRanges(m, 'flow')], [['flow:F:1', [[6, 6]]], ['flow:F:2', [[6, 6]]], ['flow:G:1', [[7, 7]]]]);
});

test('@link to="flow" takes the flow diagram ids, and link-target checks them', () => {
  const base = `${CMD('u', 'a', 'a-done')}flow F { a }\n`;
  const at = (node) => check(parse(`${base}view V(id) = [a-done*(id)] => { id } @link(to="flow", node="${node}")`)).filter((f) => f.rule === 'link-target');
  assert.deepEqual(at('flow:F:1'), []);
  assert.equal(at('flow:F:9').length, 1);
  assert.equal(check(parse(`${CMD('u', 'a', 'a-done')}view V(id) = [a-done*(id)] => { id } @link(to="flow")`)).filter((f) => f.rule === 'link-target').length, 1);
});

/* ------------------------------------------------------------ highlight data, and no require cycle */

test('flowPaths: the board boxes of each flow, its steps and everything between them', () => {
  assert.deepEqual(flowPaths(shop()), { PlaceOrder: ['cmd:addItem', 'cmd:checkout', 'policy:ChargeOrders', 'cmd:chargeCard', 'cmd:sendReceipt', 'evt:item-added', 'view:Cart', 'evt:order-placed', 'view:OrdersToCharge', 'evt:card-charged', 'pol:mailer'] });
});

test('the board of a model with a flow renders after requiring the library, and in the browser bundle', () => {
  const text = fs.readFileSync(path.join(fixture, 'orders.dsl'), 'utf8');
  const code = `const lib = require(${JSON.stringify(path.join(root, 'lib'))}); process.stdout.write(String(lib.render(lib.parse(${JSON.stringify(text)}), 'eventmodel').length > 0));`;
  assert.equal(spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' }).stdout, 'true');
  const vm = require('node:vm');
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'site', 'eventline.js'), 'utf8'), sandbox);
  const b = sandbox.window.eventline;
  const model = b.parse(text);
  assert.match(b.render(model, 'eventmodel'), /^<svg/);
  assert.deepEqual(json(b.flowPaths(model)), json(flowPaths(parse(text))));
});
