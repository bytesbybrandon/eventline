'use strict';
/* Worker declarations: worker Name { ... } @annotations (#155, specs/044-worker-declarations). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, check } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');

const bin = path.join(__dirname, '..', 'bin', 'eventline-axi');
const cli = (text, ...args) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'workers-')), 'm.dsl');
  fs.writeFileSync(file, text);
  return spawnSync(process.execPath, [bin, ...args, file], { encoding: 'utf8' });
};
const rules = (text, profile = 'core') => check(parse(text), { profile }).filter((i) => i.rule.startsWith('worker-'));
const json = (m) => JSON.parse(JSON.stringify(m));

/* ------------------------------------------------------------ US1: the statement */

test('the four forms parse into model.workers', () => {
  const m = parse([
    'worker a',
    'worker b { concurrency: 4, runtime: lambda }',
    'worker c @note("sends receipts")',
    'worker d { a: 1, solo } @note("x") @note("y")',
  ].join('\n'));
  const w = json(m).workers;
  assert.deepEqual(w[0], { name: 'a', attributes: {}, notes: [], line: 1 });
  assert.deepEqual(w[1], { name: 'b', attributes: { concurrency: '4', runtime: 'lambda' }, notes: [], line: 2 });
  assert.deepEqual(w[2].notes, ['sends receipts']);
  assert.ok(w[2].annotations.note);
  assert.deepEqual(w[3].attributes, { a: '1', solo: true });
  assert.deepEqual(w[3].notes, ['x', 'y']);
  assert.deepEqual(Object.keys(w[3]), ['name', 'attributes', 'annotations', 'notes', 'line']);
});

test('a worker inside a context has context; outside it has none', () => {
  const m = parse('worker out\ncontext Billing {\n  worker in-ctx\n}');
  assert.equal(m.workers[0].context, undefined);
  assert.equal(m.workers[1].context, 'Billing');
});

test('workers appears in JSON only when a worker is declared', () => {
  assert.ok(!('workers' in json(parse('x-done { id } -> w -> go(id)'))));
  const keys = Object.keys(json(parse('service S\nworker w')));
  assert.equal(keys[keys.indexOf('services') + 1], 'workers');
});

test('a worker declared twice is a parse error naming both lines', () => {
  assert.throws(() => parse('worker w\n\nworker w { a: 1 }'), (e) => e.line === 3 && e.message.includes('worker w is declared twice (first on line 1); a worker is declared once across the model'));
  assert.equal(parse('worker Mailer\nworker mailer').workers.length, 2, 'names compare exactly');
});

const VIEW = 'view View(id) = [y-done*(id)] => { n: count(y-done*(id)) }\n';
const policyOf = (text) => {
  const p = parse(text).policies.at(-1);
  return { event: p.trigger.event, from: p.from.map((f) => f.name), workers: p.rules.map((r) => r.worker), emits: p.rules.flatMap((r) => r.emits.map((e) => e.event)) };
};
for (const [text, want] of [
  ['worker -> x -> cmd()', { event: 'worker', from: [], workers: ['x'], emits: [] }],
  ['worker { a } -> x -> cmd(a)', { event: 'worker', from: [], workers: ['x'], emits: [] }],
  ['worker @planned -> x -> cmd()', { event: 'worker', from: [], workers: ['x'], emits: [] }],
  ['worker --[g]--> [y-done]', { event: 'worker', from: [], workers: [null], emits: ['y-done'] }],
  [VIEW + 'worker from [View] -> x -> cmd()', { event: 'worker', from: ['View'], workers: ['x'], emits: [] }],
]) {
  test(`keyword table: ${JSON.stringify(text.split('\n').at(-1))} stays a policy on the event worker`, () => {
    assert.deepEqual(policyOf(text), want);
    assert.equal((parse(text).workers || []).length, 0); // || []: the same test runs on 1.21.0, which has no workers
  });
}

test('worker followed by a line break keeps its 1.21.0 meaning', () => {
  assert.throws(() => parse('worker\nfoo -> x -> cmd()'), /Unexpected "worker"/);
  assert.throws(() => parse('worker from -> x -> cmd()'));
});

test('the Unexpected message lists worker', () => {
  assert.throws(() => parse('banana split'), /actor, service, worker, boundary/);
});

test('a policy running an undeclared worker behaves as before under core', () => {
  assert.deepEqual(rules('x-done { id } -> w -> go(id)'), []);
});

/* ------------------------------------------------------------ US2: the checks */

test('worker-kind-conflict with a service and with an actor', () => {
  const conflicts = (text) => rules(text).filter((i) => i.rule === 'worker-kind-conflict');
  const svc = conflicts('worker mailer\nservice Mailer');
  assert.deepEqual(svc.map((i) => [i.rule, i.severity, i.line, i.message]), [['worker-kind-conflict', 'error', 1, 'mailer is declared as a worker (line 1) and a service (line 2)']]);
  const act = conflicts('actor mailer\nworker mailer');
  assert.deepEqual(act.map((i) => [i.line, i.message]), [[2, 'mailer is declared as a worker (line 2) and an actor (line 1)']]);
});

test('worker-unused and its @accept', () => {
  const [u] = rules('worker audit-worker');
  assert.deepEqual([u.rule, u.severity, u.line, u.message], ['worker-unused', 'warn', 1, 'worker audit-worker is declared but no policy runs it']);
  assert.deepEqual(u.subject, { kind: 'worker', name: 'audit-worker', line: 1, endLine: 1 });
  const all = check(parse('worker audit-worker @accept(rule="worker-unused", reason="kept for the next release")'));
  const acc = all.find((i) => i.rule === 'worker-unused');
  assert.deepEqual(acc.accepted, { reason: 'kept for the next release' });
  assert.ok(!all.some((i) => i.rule === 'accept-unused'));
});

test('an @accept on a worker is checked', () => {
  const all = check(parse('worker w @accept(rule="nope", reason="r")\nx-done { id } -> w -> go(id)'));
  assert.ok(all.some((i) => i.rule === 'accept-invalid' && i.line === 1));
  const unused = check(parse('worker w @accept(rule="worker-unused", reason="r")\nx-done { id } -> w -> go(id)'));
  assert.ok(unused.some((i) => i.rule === 'accept-unused' && i.line === 1));
});

test('@hotspot on a worker is not checked', () => {
  assert.ok(!check(parse('worker w @hotspot\nx-done { id } -> w -> go(id)'), { profile: 'eventmodeling' }).some((i) => i.rule.startsWith('hotspot')));
});

test('a worker run only by a named policy is not unused', () => {
  assert.deepEqual(rules('worker w\npolicy Fan = x-done { id }\n  -> w -> go(id)'), []);
});

const UNDECLARED = `worker notification-worker
service Mailer
policy NotifyOnPayment = invoice-paid { invoiceId }
  -> fanout-worker -> sendReceipt(invoiceId)
invoice-paid { invoiceId } -> notification-worker -> notify(invoiceId)
invoice-paid { invoiceId } -> mailer -> mail(invoiceId)
invoice-paid { invoiceId } -> other -> a(invoiceId)
  -> other -> b(invoiceId)`;

test('worker-undeclared under eventmodeling, once per policy and worker', () => {
  const found = rules(UNDECLARED, 'eventmodeling').filter((i) => i.rule === 'worker-undeclared');
  assert.deepEqual(found.map((i) => [i.severity, i.line, i.message]), [
    ['info', 4, 'policy NotifyOnPayment runs fanout-worker, which is not declared'],
    ['info', 7, 'policy on "invoice-paid" runs other, which is not declared'],
  ]);
  assert.deepEqual(found[0].subject.kind, 'policy');
});

test('worker-undeclared is quiet under core and when no worker is declared', () => {
  assert.ok(!rules(UNDECLARED).some((i) => i.rule === 'worker-undeclared'));
  assert.deepEqual(rules('x-done { id } -> w -> go(id)', 'eventmodeling'), []);
});

/* ------------------------------------------------------------ US3: actors and the board */

const ACTORS = 'actor User { auth: session }\nservice Mailer { kind: worker }\nworker w { concurrency: 4, solo } @note("a") @note("b")\nworker v';

test('actors prints a workers table after the actors table', () => {
  const out = cli(ACTORS, 'actors').stdout;
  assert.match(out, /actors\[2\][^\n]*\n(?:.*\n){2}\nworkers\[2\]\{name,attributes,notes\}:\n  w,"concurrency: 4, solo: true",a; b\n  v,,\n*$/);
  const text = cli(ACTORS, 'actors', '-f', 'text').stdout;
  assert.ok(text.indexOf('workers') > text.indexOf('Mailer'));
});

test('actors -f json is {actors, workers} only when a worker is declared', () => {
  const j = JSON.parse(cli(ACTORS, 'actors', '-f', 'json').stdout);
  assert.deepEqual(Object.keys(j), ['actors', 'workers']);
  assert.deepEqual(j.workers, [{ name: 'w', attributes: 'concurrency: 4, solo: true', notes: 'a; b' }, { name: 'v', attributes: '', notes: '' }]);
  assert.ok(Array.isArray(JSON.parse(cli('actor User', 'actors', '-f', 'json').stdout)));
});

const BOARD = `worker run-by-rule
worker named-only
worker idle { runtime: lambda } @note("audits nightly")
x-done { id } -> run-by-rule -> go(id)
policy Fan = x-done { id }
  -> named-only -> fan(id)`;
const node = (b, id) => b.nodes.find((n) => n.id === id);

test('the board draws a declared worker no policy runs after the last column', () => {
  const b = buildBoard(parse(BOARD), { showUnused: true });
  const idle = node(b, 'pol:idle');
  assert.ok(idle);
  assert.equal(idle.lane, node(b, 'pol:run-by-rule').lane);
  assert.equal(idle.sub, 'worker');
  assert.deepEqual(idle.fullNotes, ['audits nightly']);
  assert.deepEqual(idle.notes, []);
  assert.deepEqual(idle.ranges, [[3, 3]]);
  assert.equal(idle.col, Math.max(...b.nodes.map((n) => n.col)));
  assert.ok(b.nodes.filter((n) => n.id !== 'pol:idle').every((n) => n.col < idle.col));
  assert.ok(!b.edges.some((e) => e.from === 'pol:idle' || e.to === 'pol:idle'));
  assert.ok(!node(b, 'pol:named-only'), 'a worker run only by a named policy has no box of its own');
});

test('a declared worker that a policy runs keeps its box', () => {
  const declared = buildBoard(parse(BOARD), { showUnused: true });
  const bare = buildBoard(parse(BOARD.split('\n').slice(3).join('\n')), { showUnused: true });
  const strip = (n) => ({ ...n, ranges: undefined });
  assert.deepEqual(strip(node(declared, 'pol:run-by-rule')), strip(node(bare, 'pol:run-by-rule')));
});

test('hiding loose ends hides a declared worker no policy runs', () => {
  const b = buildBoard(parse(BOARD), { showUnused: false });
  assert.ok(!node(b, 'pol:idle'));
  assert.ok(node(b, 'pol:run-by-rule'));
});

test('two unused workers sit in written order', () => {
  const b = buildBoard(parse('worker one\nworker two'), { showUnused: true });
  assert.ok(node(b, 'pol:one').col < node(b, 'pol:two').col);
});

test('an @link to an unused declared worker box resolves', () => {
  const text = 'worker idle\nuser -> go(id) @link(to="eventmodel", node="pol:idle")\n  --[default]--> [x-done { id }]';
  assert.ok(!check(parse(text)).some((i) => i.rule === 'link-target'));
});

/* ------------------------------------------------------------ catalogue */

test('each worker rule has a bad example that reports it and a good one that does not', () => {
  const { RULES } = require('../lib');
  for (const id of ['worker-kind-conflict', 'worker-unused', 'worker-undeclared']) {
    const r = RULES.find((x) => x.id === id);
    assert.ok(r, id);
    const profile = r.profile === 'core' ? 'core' : 'eventmodeling';
    assert.ok(check(parse(r.example.bad), { profile }).some((i) => i.rule === id), `${id} bad`);
    assert.ok(!check(parse(r.example.good), { profile }).some((i) => i.rule === id), `${id} good`);
  }
});

test('the unused worker box renders in every format, with its notes as the SVG tooltip', () => {
  const { render } = require('../lib');
  const m = parse(BOARD);
  for (const links of [false, true]) {
    const svg = render(m, 'eventmodel', 'svg', 'dark', { links });
    assert.ok(svg.includes('<title>audits nightly</title>'));
    assert.ok(/>idle</.test(svg));
    assert.match(render(m, 'eventmodel', 'mermaid', 'dark', { links }), /idle<br\/><i>worker<\/i>/);
    assert.match(render(m, 'eventmodel', 'dot', 'dark', { links }), /label="idle\\nworker"/);
  }
  assert.ok(render(parse('worker x'), 'eventmodel', 'svg', 'dark', {}).includes('>x<'));
});

test('worker-undeclared names a from [...] policy by its read models', () => {
  const text = 'worker known\nview Todo(id) = [x-done*(id)] => { id }\nfrom [Todo] -> stray -> go(id)';
  assert.deepEqual(rules(text, 'eventmodeling').filter((i) => i.rule === 'worker-undeclared').map((i) => i.message), ['policy from [Todo] runs stray, which is not declared']);
});

/* ------------------------------------------------------------ stable ids (#154) */

const ID_RULES = ['duplicate-id', 'id-conflict', 'id-coverage'];
const idFindings = (text, profile = 'core') => check(parse(text), { profile }).filter((i) => ID_RULES.includes(i.rule)).map((i) => [i.rule, i.line, i.message]);

test('@id on a worker becomes its id and leaves its annotations', () => {
  const [a, b] = json(parse('worker a @id(notifier)\nworker b { runtime: lambda } @id(fanout) @note("x")')).workers;
  assert.deepEqual(a, { name: 'a', attributes: {}, notes: [], line: 1, id: 'notifier' });
  assert.equal(b.id, 'fanout');
  assert.deepEqual(Object.keys(b.annotations), ['note']);
  assert.ok(!('id' in json(parse('worker c')).workers[0]));
});

test('a malformed or repeated @id on a worker is a parse error', () => {
  assert.throws(() => parse('worker a @id(Not An Id)'), /is not an id/);
  assert.throws(() => parse('worker a @id(x) @id(y)'), (e) => e.line === 1);
});

test('the id rules count workers', () => {
  assert.deepEqual(idFindings('worker a @id(shared)\nservice S @id(shared)\nx-done { id } -> a -> go(id)').map(([r, l]) => [r, l]), [['duplicate-id', 2]]);
  assert.match(idFindings('worker a @id(shared)\nservice S @id(shared)\nx-done { id } -> a -> go(id)')[0][2], /worker a \(line 1\)/);
  const cov = idFindings('worker a @id(one)\nworker b\nx-done { id } -> a -> go(id)\nx-done { id } -> b -> go(id)', 'eventmodeling');
  assert.deepEqual(cov, [['id-coverage', 2, '1 of 2 workers has no id, starting with worker b (line 2)']]);
});
