'use strict';

/* Spec 072 on the command line: --context, contexts, the deps context, the counts and the large-model note. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { largeText } = require('./fixtures/large-model');

const bin = path.join(__dirname, '..', 'bin', 'eventline-axi');
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd: tmp });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eventline-context-'));
const SHOP = path.join(__dirname, 'fixtures', 'context-view', 'shop.dsl');
const LARGE = path.join(tmp, 'large.dsl');
fs.writeFileSync(LARGE, largeText());
const PLAIN = path.join(tmp, 'plain.dsl');
fs.writeFileSync(PLAIN, 'user -> go(x)\n  --[default]--> [went { x }]\n');

test('diagram --context draws one context', () => {
  const r = run('diagram', 'eventmodel', SHOP, '--context', 'Stock');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Shop · event model · Stock/);
  assert.doesNotMatch(r.stdout, /addProduct/);
});

test('diagram --context stops on a name the model lacks, a model without contexts and --links', () => {
  const out = path.join(tmp, 'never.svg');
  const cases = [
    [[SHOP, '--context', 'Stok'], 'error: Stok is not a context of this model; did you mean Stock? Its contexts are Catalog, Stock'],
    [[SHOP, '--context', 'stock'], 'error: stock is not a context of this model; did you mean Stock? Its contexts are Catalog, Stock'],
    [[PLAIN, '--context', 'A'], 'error: this model has no contexts; wrap statements in context Name { ... } to draw one'],
    [[SHOP, '--context', 'Stock', '--links'], 'error: --links cannot be used with --context yet'],
  ];
  for (const [args, message] of cases) {
    const r = run('diagram', 'eventmodel', ...args, '-o', out);
    assert.equal(r.status, 1, args.join(' '));
    assert.equal(r.stderr.trim(), message);
    assert.equal(r.stdout, '');
    assert.ok(!fs.existsSync(out));
  }
});

test('--context given twice draws the last, and only diagram and diagrams take it', () => {
  assert.match(run('diagram', 'eventmodel', SHOP, '--context', 'Catalog', '--context', 'Stock').stdout, /event model · Stock/);
  for (const cmd of ['validate', 'parse']) {
    const r = run(cmd, SHOP, '--context', 'Stock');
    assert.equal(r.status, 1, cmd);
    assert.match(r.stderr, /unknown option '--context'/);
  }
});

test('deps names the context of what it traces, after its kind', () => {
  const context = (entity) => JSON.parse(run('deps', SHOP, entity, '-f', 'json').stdout).context;
  assert.equal(context('countStock'), 'Stock');
  assert.equal(context('product-added'), 'Catalog');
  assert.equal(context('stock-alerted'), 'Stock');
  assert.equal(context('audited'), '(outside any context)');
  assert.equal(context('stock-worker'), 'Stock');
  assert.equal(context('nothing'), '');
  assert.match(run('deps', SHOP, 'product-added').stdout, /^deps:\n  entity: product-added\n  kind: event\n  context: Catalog\n/);
  assert.match(run('deps', SHOP, 'audited').stdout, /\n  context: \(outside any context\)\n/);
});
