'use strict';

// The listing, tracing and diagram commands, run through the CLI on a fixture that uses every shape they print.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const bin = path.join(__dirname, '..', 'bin', 'eventline-axi');
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8' });

const MODEL = `system Shop {
  external: stripe (payments), mailer
  data-classification: pii
  constraint: carts expire after 30 days
}

actor Customer { auth: session, tier: pro, mfa: required, scope: carts }
actor Guest { scope: browse }
service Billing { team: payments, critical }
service Mailer

boundary Cart(cartId)

readmodel CartSummary(cartId: id) = [item-added*(cartId)] => { total: number }
  @trigger(type=ui, name="CartScreen", part="Cart summary", route="GET /carts/{id}")

readmodel OpenCarts(cartId: id) = [item-added*(cartId)] => { total: number }
  @trigger

Customer -> addItem(cartId: id) in Cart(cartId)
  @trigger(type=ui, name="CartScreen", part="Add button", route="POST /carts/{id}/items")
  --[default]--> [item-added { cartId }]

Guest -> checkout(cartId: id) in Cart(cartId)
  @trigger
  on [item-added(cartId)]
  from [CartSummary(cartId)]
  --[default]--> [order-placed { cartId }]

policy ShipOrder = order-placed { cartId } -> shipper -> ship(cartId)

order-placed { cartId } -> auditor -> [order-audited { cartId }]

every 1 hours
  from [OpenCarts(cartId)]
  -> reminder-sender -> remind(cartId)
`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventline-cli-'));
const file = path.join(dir, 'shop.dsl');
fs.writeFileSync(file, MODEL);
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const json = (...args) => {
  const r = run(...args, '-f', 'json');
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};

test('actors lists every actor, then every service with its team and other attributes, with blanks for what a row does not set', () => {
  assert.deepEqual(json('actors', file), [
    { kind: 'actor', name: 'Customer', auth: 'session', tier: 'pro', mfa: 'required', scope: 'carts', team: '', component: '', attributes: '' },
    { kind: 'actor', name: 'Guest', auth: '', tier: '', mfa: '', scope: 'browse', team: '', component: '', attributes: '' },
    { kind: 'service', name: 'Billing', auth: '', tier: '', mfa: '', scope: '', team: 'payments', component: '', attributes: 'critical: true' },
    { kind: 'service', name: 'Mailer', auth: '', tier: '', mfa: '', scope: '', team: '', component: '', attributes: '' },
  ]);
  const toon = run('actors', file);
  assert.equal(toon.status, 0, toon.stderr);
  assert.ok(toon.stdout.includes('actors[4]{kind,name,auth,tier,mfa,scope,team,component,attributes}:'), toon.stdout);
  assert.ok(toon.stdout.includes('service,Billing,,,,,payments,,"critical: true"'), toon.stdout);
  assert.match(run('actors', file, '-f', 'text').stdout, /Billing/);
});

test('actors lists services when a model has no actors, and prints its empty result when it has neither', () => {
  const only = path.join(dir, 'only-services.dsl');
  fs.writeFileSync(only, 'service Billing { team: payments }\nbilling -> bill(id)\n  --[default]--> [billed { id }]\n');
  assert.deepEqual(json('actors', only).map((r) => [r.kind, r.name, r.team, r.attributes]), [['service', 'Billing', 'payments', '']]);
  const none = path.join(dir, 'no-actors.dsl');
  fs.writeFileSync(none, 'event thing-happened { id }\n');
  assert.deepEqual(json('actors', none), []);
  assert.equal(run('actors', none).stdout, 'actors: 0 results\n\n');
  assert.match(run('actors', none, '-f', 'text').stdout, /^actors: \(empty\)/);
});

test('a bare or empty team counts as no team and never shows in attributes', () => {
  const f = path.join(dir, 'bare-team.dsl');
  fs.writeFileSync(f, 'service Billing { team, critical }\nservice Mailer { team: }\n');
  assert.deepEqual(json('actors', f).map((r) => [r.name, r.team, r.attributes]), [['Billing', '', 'critical: true'], ['Mailer', '', '']]);
  assert.ok(run('parse', f).stdout.includes('services[2]{name,team,component,attributes}:\n  Billing,,,"critical: true"\n  Mailer,,,\n'));
});

test('service kind: actors and parse show the kind as written in component, valid or not, and never in attributes', () => {
  const f = path.join(dir, 'kinds.dsl');
  fs.writeFileSync(f, [
    'service Billing { kind: api, team: payments }',
    'service Mailer { kind: worker }',
    'service Ledger { team: finance }',
    'service Old { kind: internal, critical }',
    'service Bare { kind }',
    'service Empty { kind: }',
    'billing -> charge(id) --[default]--> [charged { id }]',
  ].join('\n') + '\n');
  assert.deepEqual(json('actors', f).map((r) => [r.name, r.team, r.component, r.attributes]), [
    ['Billing', 'payments', 'api', ''], ['Mailer', '', 'worker', ''], ['Ledger', 'finance', '', ''], ['Old', '', 'internal', 'critical: true'], ['Bare', '', '', ''], ['Empty', '', '', ''],
  ]);
  const toon = run('actors', f).stdout;
  assert.ok(toon.includes('actors[6]{kind,name,auth,tier,mfa,scope,team,component,attributes}:'), toon);
  assert.ok(toon.includes('service,Old,,,,,,internal,"critical: true"'), toon);
  assert.match(run('actors', f, '-f', 'text').stdout, /component/);
  assert.ok(run('parse', f).stdout.includes('services[6]{name,team,component,attributes}:\n  Billing,payments,api,\n  Mailer,,worker,\n  Ledger,finance,,\n  Old,,internal,"critical: true"\n  Bare,,,\n  Empty,,,\n'));
  assert.match(run('parse', f, '-f', 'text').stdout, /component/);
  assert.equal(json('parse', f).services[3].attributes.kind, 'internal', 'parse -f json keeps the parsed model');
});

test('triggers lists command and read model triggers, with blanks for a bare @trigger', () => {
  assert.deepEqual(json('triggers', file), [
    { trigger: 'CartScreen', part: 'Add button', type: 'ui', route: 'POST /carts/{id}/items', actor: 'Customer', reaches: 'addItem()' },
    { trigger: '', part: '', type: '', route: '', actor: 'Guest', reaches: 'checkout()' },
    { trigger: 'CartScreen', part: 'Cart summary', type: 'ui', route: 'GET /carts/{id}', actor: '', reaches: 'read model CartSummary' },
    { trigger: '', part: '', type: '', route: '', actor: '', reaches: 'read model OpenCarts' },
  ]);
});

test('deps traces what an event, read model, command, worker or policy reads and what reads it', () => {
  const deps = (entity) => { const d = json('deps', file, entity); delete d.entity; assert.equal(d.context, '', 'no contexts, no context (#072)'); delete d.context; return d; };
  assert.deepEqual(deps('item-added'), { kind: 'event', dependsOn: ['command:addItem'], dependedBy: ['command:checkout', 'view:CartSummary', 'view:OpenCarts'] });
  assert.deepEqual(deps('CartSummary'), { kind: 'view', dependsOn: ['event:item-added'], dependedBy: ['command:checkout'] });
  assert.deepEqual(deps('checkout'), { kind: 'command', dependsOn: ['event:item-added', 'view:CartSummary'], dependedBy: ['event:order-placed'] });
  assert.deepEqual(deps('ShipOrder'), { kind: 'policy', dependsOn: ['event:order-placed'], dependedBy: ['command:ship'] });
  assert.deepEqual(deps('auditor'), { kind: 'worker', dependsOn: ['event:order-placed'], dependedBy: ['event:order-audited'] });
  assert.deepEqual(deps('reminder-sender'), { kind: 'worker', dependsOn: ['schedule:every 1 hours', 'view:OpenCarts'], dependedBy: ['command:remind'] });
  assert.deepEqual(deps('nothing-here'), { kind: 'unknown', dependsOn: [], dependedBy: [] });
});

test('parse prints the system, counts and a table per kind of statement', () => {
  const r = run('parse', file);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp(`^file: ${file.replace(/[\\.]/g, '\\$&')}\n`));
  for (const t of ['counts:\n  actors: 2\n  contexts: 0\n  services: 2\n', 'actors[2]{name,auth,tier}:', 'services[2]{name,team,component,attributes}:\n  Billing,payments,,"critical: true"\n  Mailer,,,\n', 'commands[2]{actor,name,params}:', 'views[2]{name,params}:', 'boundaries[1]{name,params}:', 'policies[3]{event,rules,name}:']) assert.ok(r.stdout.includes(t), t);
  assert.match(r.stdout, /system:\n  name: Shop\n  external: "stripe \(payments\), mailer"\n  data-classification: pii\n  constraints\[1\]:\n    - carts expire after 30 days\n/);
  assert.match(r.stdout, /Guest,checkout,cartId/);
  const bare = path.join(dir, 'bare.dsl');
  fs.writeFileSync(bare, 'event thing-happened { id }\n');
  const b = run('parse', bare);
  assert.equal(b.status, 0, b.stderr);
  assert.doesNotMatch(b.stdout, /actors\[|services\[|commands\[|views\[|boundaries\[|policies\[/);
  assert.match(b.stdout, /counts:\n  actors: 0\n  contexts: 0\n  services: 0\n/);
  assert.ok(r.stdout.indexOf('services[2]') > r.stdout.indexOf('actors[2]') && r.stdout.indexOf('services[2]') < r.stdout.indexOf('commands[2]'), 'services after actors, before commands');
});

test('rules prints the catalogue, one profile of it, or an error for an unknown profile', () => {
  const all = json('rules');
  const em = json('rules', '--profile', 'eventmodeling');
  assert.ok(em.length > 0 && em.length < all.length);
  assert.ok(em.every((r) => r.profile === 'eventmodeling'));
  const text = run('rules');
  assert.match(text.stdout, /rules\[\d+\]\{id,namespace,tier,profile,severity,category,title\}/);
  assert.match(text.stdout, /\n  on-facts,eventline,core,core,error,/);
  assert.match(text.stdout, /--profile eventmodeling/);
  const bad = run('rules', '--profile', 'nope');
  assert.equal(bad.status, 1);
  assert.equal(bad.stderr.trim(), 'error: Unknown profile "nope". Loaded profiles: eventline:core, eventline:workshop, eventline:eventmodeling, eventline:slicerm');
  assert.deepEqual(json('rules', '--profile', 'eventline:slicerm').map((r) => r.id), json('rules', '--profile', 'slicerm').map((r) => r.id));
});

test('rules --extension lists an extension\'s rules after eventline\'s, and --profile takes its ns:name', () => {
  const all = json('rules', '--extension', '@productline/kernel/example');
  assert.equal(all.length, json('rules').length + 1);
  assert.deepEqual(all.at(-1), { id: 'unowned-command', namespace: 'example', tier: 'extension', profile: 'core', severity: 'info', category: 'ownership', title: 'A command has no owner', why: 'Every command should name the team that owns it.', fix: 'Add @example.owner(team) to the command, or an owner line in an example block or sidecar.' });
  assert.deepEqual(json('rules', '--extension', '@productline/kernel/example', '--profile', 'example:strict'), []);
  const bad = run('rules', '--profile', 'example:strict');
  assert.equal(bad.status, 1);
  assert.equal(bad.stderr.trim(), 'error: Unknown profile "example:strict". Loaded profiles: eventline:core, eventline:workshop, eventline:eventmodeling, eventline:slicerm');
  assert.match(run('rules', '--extension', './nowhere.js').stderr, /^error: Cannot load extension \.\/nowhere\.js: module not found/);
});

test('validate takes --profile more than once, later ones winning, and prints another namespace\'s rule as ns.rule', () => {
  const f = path.join(dir, 'mixed.dsl');
  fs.writeFileSync(f, 'actor user\nuser -> place(id) @example.owner(team-a)\n  --[default]--> [order-placed { id }, order-noted { id }, order-logged { id }]\nuser -> cancel(id)\n  --[default]--> [order-cancelled { id }]\n');
  const sev = (args, rule) => JSON.parse(run('validate', f, '-f', 'json', ...args).stdout).filter((i) => i.rule === rule).map((i) => [i.severity, i.namespace, i.tier]);
  const ext = ['--extension', '@productline/kernel/example'];
  assert.deepEqual(sev(['-p', 'eventmodeling'], 'many-events'), [['info', 'eventline', 'core']]);
  assert.deepEqual(sev(['-p', 'eventmodeling', '-p', 'example:strict', ...ext], 'many-events'), [['warn', 'eventline', 'core']]);
  assert.deepEqual(sev(['-p', 'example:strict', '-p', 'workshop', ...ext], 'many-events'), [['info', 'eventline', 'core']]);
  const text = run('validate', f, ...ext).stdout;
  assert.match(text, /\n  info,example\.unowned-command,Command cancel has no owner,4\n/);
  assert.match(text, /\n  info,command-inputs,/);
});

test('validate exits 1 on an error finding and 0 without one, in text and json alike (#177)', () => {
  const ok = path.join(dir, 'clean.dsl');
  const bad = path.join(dir, 'unknown-boundary.dsl');
  fs.writeFileSync(ok, 'actor user\nuser -> place(id)\n  --[default]--> [order-placed { id }]\n');
  fs.writeFileSync(bad, 'actor user\nuser -> place(id) in Nowhere(id)\n  --[default]--> [order-placed { id }]\n');
  for (const format of [[], ['-f', 'json']]) {
    assert.equal(run('validate', ok, ...format).status, 0, format.join(' '));
    const r = run('validate', bad, ...format);
    assert.equal(r.status, 1, format.join(' '));
    assert.match(r.stdout, /unknown-boundary/);
  }
});

test('diagrams writes every kind in every format, and skips a kind the model has nothing for', () => {
  const out = path.join(dir, 'diagrams');
  const r = run('diagrams', file, '-o', out);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /skipped contextmap/);
  const written = fs.readdirSync(out).sort();
  assert.ok(written.includes('eventmodel.svg') && written.includes('eventmodel.mmd') && written.includes('eventmodel.dot'), written.join(' '));
  assert.ok(!written.some((f) => f.startsWith('contextmap.')));
  assert.match(r.stdout, new RegExp(`wrote ${written.length} files to `));
});

test('diagram and diagrams take a rule set: the to-do read model only under the Event Modeling ones', () => {
  const f = path.join(dir, 'todo.dsl');
  fs.writeFileSync(f, 'user -> start(id)\n  --[default]--> [x-happened { id }]\nx-happened { id } -> w -> go(id)\n');
  const core = run('diagram', 'eventmodel', f);
  assert.equal(core.status, 0, core.stderr);
  assert.doesNotMatch(core.stdout, /implied:x-happened/);
  const em = run('diagram', 'eventmodel', f, '-p', 'eventmodeling');
  assert.equal(em.status, 0, em.stderr);
  assert.match(em.stdout, /implied:x-happened/);
  const out = path.join(dir, 'todo-diagrams');
  assert.equal(run('diagrams', f, '-o', out, '--profile', 'slicerm').status, 0);
  assert.match(fs.readFileSync(path.join(out, 'eventmodel.mmd'), 'utf8'), /implied/);
  const listed = run('diagram', 'eventmodel', f, '-p', 'eventmodeling', '-p', 'example:strict', '--extension', '@productline/kernel/example');
  assert.equal(listed.status, 0, listed.stderr);
  assert.equal(listed.stdout, em.stdout, 'a list through an extension profile draws as eventmodeling');
  assert.match(run('diagram', 'eventmodel', f, '-p', 'example:strict', '--extension', '@productline/kernel/example').stdout, /implied:x-happened/);
  for (const args of [['diagram', 'eventmodel', f, '-p', 'nope'], ['diagrams', f, '-o', out, '-p', 'nope']]) {
    const bad = run(...args);
    assert.equal(bad.status, 1, args.join(' '));
    assert.equal(bad.stderr.trim(), 'error: Unknown profile "nope". Loaded profiles: eventline:core, eventline:workshop, eventline:eventmodeling, eventline:slicerm');
  }
});
