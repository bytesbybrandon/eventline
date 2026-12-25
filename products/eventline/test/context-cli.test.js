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

test('diagrams --context writes one context into diagrams/<name>/, or into -o, and skips a flow diagram with nothing in it', () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'diagrams-'));
  const r = spawnSync(process.execPath, [bin, 'diagrams', SHOP, '--context', 'Stock'], { encoding: 'utf8', cwd: dir });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /skipped flow: No flow has a step in Stock\./);
  assert.ok(fs.readFileSync(path.join(dir, 'diagrams', 'Stock', 'eventmodel.svg'), 'utf8').includes('Shop · event model · Stock'));
  assert.ok(!fs.existsSync(path.join(dir, 'diagrams', 'eventmodel.svg')));
  const mine = path.join(dir, 'mine');
  assert.equal(spawnSync(process.execPath, [bin, 'diagrams', SHOP, '--context', 'Stock', '-o', mine], { encoding: 'utf8', cwd: dir }).status, 0);
  assert.ok(fs.existsSync(path.join(mine, 'contextmap.svg')));
  const links = path.join(dir, 'links');
  const l = spawnSync(process.execPath, [bin, 'diagrams', SHOP, '--context', 'Stock', '--links', '-o', links], { encoding: 'utf8', cwd: dir });
  assert.equal(l.status, 1);
  assert.equal(l.stderr.trim(), 'error: --links cannot be used with --context yet');
  assert.ok(!fs.existsSync(links));
});

test('a large model opens on its contexts and says once that one can be drawn', () => {
  const home = run(LARGE);
  assert.match(home.stdout, /\ncounts:\n  actors: 3\n  contexts: 20\n/);
  assert.match(home.stdout, /\ncontexts\[20\]\{name,role,description,commands,readmodels,events,uses,usedBy\}:\n  Catalog,core,What the shop sells,12,3,12,Suppliers,"Stock, Search"\n/);
  assert.match(home.stdout, /\n  - Run `eventline-axi diagram eventmodel <file> --context <name>` to draw one context\n/);
  const json = JSON.parse(run(LARGE, '-f', 'json').stdout);
  assert.equal(json.counts.contexts, 20);
  assert.equal(json.contexts.length, 20);
  assert.deepEqual(json.contexts[0].usedBy, ['Stock', 'Search']);
  assert.match(run('parse', LARGE).stdout, /\n  contexts: 20\n/);
  const note = 'note: this model has 20 contexts; --context <name> draws one';
  const board = run('diagram', 'eventmodel', LARGE, '-o', path.join(tmp, 'large.svg'));
  assert.equal(board.status, 0);
  assert.equal(board.stderr.split('\n').filter((l) => l.startsWith('note:')).join(), note);
  const all = run('diagrams', LARGE, '-o', path.join(tmp, 'large'));
  assert.equal(all.status, 0);
  assert.equal(all.stderr.split('\n').filter((l) => l.startsWith('note:')).join(), note);
  assert.doesNotMatch(run('diagram', 'eventmodel', LARGE, '--context', 'Stock').stderr, /note:/);
  assert.doesNotMatch(run('diagram', 'context', LARGE).stderr, /note:/);
});

test('a small model\'s home view only gains the count', () => {
  const home = run(SHOP);
  assert.match(home.stdout, /\n  contexts: 2\n/);
  assert.doesNotMatch(home.stdout, /contexts\[/);
  assert.doesNotMatch(home.stdout, /--context/);
  assert.equal(JSON.parse(run(SHOP, '-f', 'json').stdout).contexts, undefined);
  assert.doesNotMatch(run('diagram', 'eventmodel', SHOP).stderr, /note:/);
});
