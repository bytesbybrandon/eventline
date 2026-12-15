'use strict';

/* Whether a read model is updated inline or async (issue #86, specs/022-readmodel-update). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, ParseError, check, render } = require('../lib');
const { containers, dataflow, deployment } = require('../lib/diagram/system');

const ROOT = path.join(__dirname, '..');
const SHORT = (inline = ' @update(inline)', asyncMode = ' @update(async)') => `system Shortener {
  region: eu, us
}
actor user
boundary ShortUrl(key)

user -> shorten(key, target) in ShortUrl(key)
  from [ShortUrls(key) @strong as existing]
  --[existing.target]--> reject TAKEN
  --[default]--> [short-url-created { key, target }]

user -> follow(key) in ShortUrl(key)
  --[default]--> [short-url-followed { key }]

readmodel ShortUrls(key) = [short-url-created*(key)] => { target }${inline}
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number }${asyncMode}
`;
const SHORTENER = SHORT();
const PLAIN = SHORT('', '');

const fails = (text, line) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && /inline/.test(e.message) && /async/.test(e.message), text);
const found = (text, rule) => check(parse(text)).filter((f) => f.rule === rule);
const node = (d, id) => d.nodes.find((n) => n.id === id);
const into = (d, id) => d.edges.filter((e) => e.to === id);
const bin = path.join(ROOT, 'bin', 'eventline-axi');
const cli = (text, ...args) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'update-'));
  const file = path.join(dir, 'm.eventline');
  fs.writeFileSync(file, text);
  return spawnSync(process.execPath, [bin, args[0], file, ...args.slice(1)], { encoding: 'utf8' }).stdout;
};

/* --- User Story 1: parse --- */

test('US1: the update mode is parsed and taken out of annotations', () => {
  const m = parse(SHORTENER);
  assert.equal(m.views[0].update, 'inline');
  assert.equal(m.views[1].update, 'async');
  assert.ok(!('update' in m.views[0].annotations));
  const json = m.toJSON();
  assert.deepEqual(json.views.map((v) => v.update), ['inline', 'async']);
});

test('US1: no @update means no update key, and @update on a command stays an annotation', () => {
  const m = parse(PLAIN);
  assert.ok(m.views.every((v) => !('update' in v)));
  assert.ok(!/"update"/.test(JSON.stringify(m.toJSON().views)));
  const c = parse('actor user\nuser -> go(a) @update(inline)\n  --[default]--> [x-done { a }]\n').commands[0];
  assert.ok('update' in c.annotations);
});

test('US1: malformed update modes are parse errors on the read model line', () => {
  const rm = (ann) => `actor user\nreadmodel R(id) = [x-done*(id)] => { id } ${ann}\n`;
  for (const ann of ['@update', '@update()', '@update(sync)', '@update(mode=inline)', '@update("inline")', '@update<inline>', '@update(inline, async)', '@update(inline) @update(async)']) fails(rm(ann), 2);
});

/* --- User Story 2: inline-foreign-event --- */

const CTX = (readCtx, extra = '') => `actor user
context Billing {
  publishes: invoice-opened
  user -> openInvoice(invoiceId)
    --[default]--> [invoice-opened { invoiceId }]
}
${extra}${readCtx ? `context ${readCtx} {\n  readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(inline)\n}` : 'readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(inline)'}
`;

test('US2: an inline read model folding an event of another context is reported once on its line', () => {
  const text = CTX('Shipping');
  const f = found(text, 'inline-foreign-event');
  assert.equal(f.length, 1);
  assert.equal(f[0].severity, 'warn');
  assert.equal(f[0].line, parse(text).views[0].line);
  assert.equal(f[0].message, 'Read model "Labels" is @update(inline) but folds "invoice-opened", which is recorded only in context Billing, so no write in its store updates it in the same transaction');
});

test('US2: the shortener and unstated or async read models give no finding', () => {
  assert.equal(found(SHORTENER, 'inline-foreign-event').length, 0);
  assert.equal(found(CTX('Shipping').replace('@update(inline)', ''), 'inline-foreign-event').length, 0);
  assert.equal(found(CTX('Shipping').replace('@update(inline)', '@update(async)'), 'inline-foreign-event').length, 0);
});

test('US2: an event nothing records is reported as from outside the model', () => {
  const f = found('readmodel Labels(id) = [label-printed*(id), label-printed(id)] => { id } @update(inline)\n', 'inline-foreign-event');
  assert.equal(f.length, 1);
  assert.match(f[0].message, /folds "label-printed", which nothing in the model records, so/);
});

test('US2: where an event is recorded: outside any context, several contexts, and mixed', () => {
  assert.match(found(CTX(null), 'inline-foreign-event')[0].message, /which is recorded only in context Billing, so/);
  const top = 'actor user\nuser -> openInvoice(invoiceId)\n  --[default]--> [invoice-opened { invoiceId }]\n';
  assert.match(found(top + 'context Shipping {\n  readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(inline)\n}\n', 'inline-foreign-event')[0].message, /which is recorded only outside any context, so/);
  const orders = 'context Orders {\n  user -> reopen(invoiceId)\n    --[default]--> [invoice-opened { invoiceId }]\n}\ncontext Audit {\n  user -> audit(invoiceId)\n    --[default]--> [invoice-opened { invoiceId }]\n}\n';
  assert.match(found(CTX('Shipping', orders), 'inline-foreign-event')[0].message, /recorded only in contexts Billing, Orders and Audit, so/);
  assert.match(found(CTX('Shipping', top.replace('actor user\n', '')), 'inline-foreign-event')[0].message, /recorded only in context Billing and outside any context, so/);
});

test('US2: a read model source is left to view-from-view', () => {
  const text = 'actor user\nuser -> go(id)\n  --[default]--> [x-done { id }]\nreadmodel A(id) = [x-done*(id)] => { id }\nreadmodel B(id) = [A(id)] => { id } @update(inline)\n';
  assert.equal(found(text, 'inline-foreign-event').length, 0);
  assert.equal(found(text, 'view-from-view').length, 1);
});

test('US2: recorded in its own context too, by a policy, or with no contexts: no finding', () => {
  const own = 'context Shipping {\n  user -> relabel(invoiceId)\n    --[default]--> [invoice-opened { invoiceId }]\n}\n';
  assert.equal(found(CTX('Shipping', own), 'inline-foreign-event').length, 0);
  const pol = 'actor user\nuser -> pay(id)\n  --[default]--> [invoice-paid { id }]\ninvoice-paid { id } -> clerk -> [receipt-issued { id }]\nreadmodel Receipts(id) = [receipt-issued*(id), invoice-paid*(id)] => { id } @update(inline)\n';
  assert.equal(found(pol, 'inline-foreign-event').length, 0);
  assert.equal(found(SHORTENER, 'inline-foreign-event').length, 0);
});

/* --- User Story 3: strong-async-read --- */

const REPORT = (fresh, mode = '@update(async)') => `actor user
user -> report(key)
  from [ClickStats(key) ${fresh} as stats]
  --[stats.clicks > 1000]--> reject TOO_POPULAR
  --[default]--> [short-url-reported { key }]
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } ${mode}
`;

test('US3: a @strong read of an async read model gets one strong-async-read and no lagging-guard', () => {
  const text = REPORT('@strong');
  const f = found(text, 'strong-async-read');
  assert.equal(f.length, 1);
  assert.equal(f[0].severity, 'warn');
  assert.equal(f[0].line, 2);
  assert.equal(f[0].message, 'Command "user -> report" reads read model "ClickStats" @strong, but ClickStats is @update(async), so it can lag the write');
  assert.equal(found(text, 'lagging-guard').length, 0);
});

test('US3: other freshness, inline and unstated read models give no strong-async-read', () => {
  for (const t of [REPORT('@eventual'), REPORT('@fresh<10s>'), REPORT('@strong', '@update(inline)'), REPORT('@strong', '')]) assert.equal(found(t, 'strong-async-read').length, 0, t);
});

test('US3: policy reads are not checked', () => {
  const text = 'actor user\nuser -> follow(key)\n  --[default]--> [short-url-followed { key }]\nreadmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(async)\nshort-url-followed from [ClickStats(key) @strong] -> counter -> tally(key)\n';
  assert.equal(found(text, 'strong-async-read').length, 0);
});

test('US3: lagging-guard is quiet for an inline read model whatever the freshness, and freshness stays', () => {
  for (const fresh of ['', '@eventual', '@fresh<10s>', '@strong']) assert.equal(found(REPORT(fresh, '@update(inline)'), 'lagging-guard').length, 0, fresh);
  assert.equal(found(REPORT('', '@update(inline)'), 'freshness').length, 1);
  assert.equal(found(REPORT('', '@update(async)'), 'lagging-guard').length, 1);
  assert.equal(found(REPORT('', ''), 'lagging-guard').length, 1);
});

/* --- User Story 4: diagrams and listing --- */

test('US4: containers labels the mode and feeds an inline read model from the Command API', () => {
  const d = containers(parse(SHORTENER));
  assert.equal(node(d, 'view:ShortUrls').sub, 'read model, inline');
  assert.equal(node(d, 'view:ClickStats').sub, 'read model, async projector');
  assert.deepEqual(into(d, 'view:ShortUrls').map((e) => [e.from, e.label]), [['api', 'inline: short-url-created']]);
  assert.deepEqual(into(d, 'view:ClickStats').map((e) => e.from), ['store']);
});

test('US4: containers keeps the store arrow when no command records a folded event, and the cache text', () => {
  const text = 'actor user\nreadmodel R(id) = [x-done*(id)] => { id } @update(inline) @cache(key="r", ttl=60s)\n';
  const d = containers(parse(text));
  assert.equal(node(d, 'view:R').sub, 'read model, inline, cache ttl 60s');
  assert.deepEqual(into(d, 'view:R').map((e) => e.from), ['store']);
});

test('US4: deployment labels each region box with the mode', () => {
  const d = deployment(parse(SHORTENER));
  assert.equal(node(d, 'eu:view:ShortUrls').sub, 'inline');
  assert.equal(node(d, 'us:view:ClickStats').sub, 'async projector');
  const plain = deployment(parse(PLAIN));
  assert.deepEqual(into(d, 'eu:view:ShortUrls'), into(plain, 'eu:view:ShortUrls'));
  const cached = deployment(parse(SHORTENER.replace('{ target } @update(inline)', '{ target } @update(inline) @cache(key="s", ttl=1h)')));
  assert.equal(node(cached, 'eu:view:ShortUrls').sub, 'inline, cache ttl 1h');
});

test('US4: data flow feeds an inline read model from its recorders and keeps the log for the rest', () => {
  const d = dataflow(parse(SHORTENER));
  assert.equal(node(d, 'view:ShortUrls').sub, 'data store, read model, inline');
  assert.equal(node(d, 'view:ClickStats').sub, 'data store, read model, async projector');
  assert.deepEqual(into(d, 'view:ShortUrls').map((e) => [e.from, e.label]), [['cmd:shorten', 'short-url-created']]);
  assert.deepEqual(into(d, 'view:ClickStats').map((e) => e.from), ['log']);
  const mixed = 'actor user\nuser -> pay(id)\n  --[default]--> [invoice-paid { id }]\ninvoice-paid { id } -> clerk -> [receipt-issued { id }]\nreadmodel Receipts(id) = [invoice-paid*(id), receipt-issued*(id), refund-noted*(id)] => { id } @update(inline)\n';
  assert.deepEqual(into(dataflow(parse(mixed)), 'view:Receipts').map((e) => [e.from, e.label]), [['cmd:pay', 'invoice-paid'], ['worker:clerk', 'receipt-issued'], ['log', 'refund-noted']]);
  const svc = `service Clerk { kind: worker }\n${mixed}`;
  assert.deepEqual(into(dataflow(parse(svc)), 'view:Receipts').map((e) => e.from), ['cmd:pay', 'service:clerk', 'log']);
});

test('US4: no @update draws every diagram and the board as before; the board ignores the mode', () => {
  assert.equal(render(parse(SHORTENER), 'eventmodel'), render(parse(PLAIN), 'eventmodel'));
  const before = containers(parse(PLAIN));
  assert.equal(node(before, 'view:ShortUrls').sub, 'read model');
  assert.deepEqual(into(before, 'view:ShortUrls').map((e) => e.from), ['store']);
  assert.equal(node(dataflow(parse(PLAIN)), 'view:ShortUrls').sub, 'data store, read model');
  assert.equal(node(deployment(parse(PLAIN)), 'eu:view:ShortUrls').sub, 'read model');
});

test('US4: views shows the mode at the end of the annotations column', () => {
  const out = cli(SHORTENER.replace('{ target } @update(inline)', '{ target } @projection @update(inline)'), 'views', '-f', 'json');
  const rows = JSON.parse(out);
  assert.equal(rows[0].annotations, 'projection,update inline');
  assert.equal(rows[1].annotations, 'update async');
  const plain = JSON.parse(cli(PLAIN, 'views', '-f', 'json'));
  assert.deepEqual(plain.map((r) => r.annotations), ['', '']);
});
