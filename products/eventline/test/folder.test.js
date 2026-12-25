'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load } = require('../lib/folder');
const { check } = require('../lib');

const tmp = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'el-'));
  for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), t);
  return dir;
};
const CMD = 'user -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]\n';
const VIEW = 'view Cart(cartId) = [item-added*(cartId)] => { cartId, sku }\n';

test('a folder is one model: references resolve across files and where a statement lives changes nothing', () => {
  const a = load(tmp({ 'a.dsl': CMD, 'b.dsl': VIEW }));
  const b = load(tmp({ 'a.dsl': VIEW, 'b.dsl': CMD }));
  assert.equal(a.model.views.length, 1);
  assert.equal(a.model.events.get('item-added').consumedBy[0].name, 'Cart');
  const sig = (m) => check(m, { profile: 'eventmodeling' }).map((i) => i.rule).sort().join();
  assert.equal(sig(a.model), sig(b.model));
  const c = load(tmp({ 'all.dsl': CMD + VIEW }));
  assert.equal(sig(a.model), sig(c.model), 'the same as one file');
});

test('findings and parse errors name the file and the line inside it; dot files, other extensions and subfolders are ignored', () => {
  const dir = tmp({ 'a.dsl': CMD, 'b.dsl': '\n' + VIEW.replace('sku }', 'sku, zz }'), 'notes.md': 'x', '.hidden.dsl': 'garbage ->' });
  fs.mkdirSync(path.join(dir, 'sub')); fs.writeFileSync(path.join(dir, 'sub', 'c.dsl'), 'garbage ->');
  const l = load(dir);
  assert.deepEqual(l.files.map((f) => f.name), ['a.dsl', 'b.dsl']);
  const issue = check(l.model, { profile: 'eventmodeling' }).find((i) => i.rule === 'unsourced-view-field');
  assert.deepEqual(l.locate(issue.line), { file: 'b.dsl', line: 2 });
  assert.throws(() => load(tmp({ 'a.dsl': CMD, 'z.dsl': 'user -> a(\n' })), (e) => e.file === 'z.dsl' && /^z\.dsl: /.test(e.message));
  assert.throws(() => load(tmp({ 'x.md': 'x' })), /No \.dsl files/);
});

// #214: repeats only the joined parse sees name both files and the line in each, as #51's read model repeat does.
const twoFiles = (a, b) => { try { load(tmp({ 'a.dsl': a, 'b.dsl': b })); } catch (e) { return [e.message, e.file, e.line]; } assert.fail('no error'); };
const PLACE = 'actor User\n\nUser -> place(id)\n  --[default]--> [order-placed { id }]\n';
const LATER = '// more\n\n';

test('#214 US1: a worker, event or flow declared in two files names both files and lines', () => {
  assert.deepEqual(twoFiles('worker mailer\n', LATER + 'worker mailer\n'),
    ['b.dsl: worker mailer is declared twice (first in a.dsl on line 1); a worker is declared once across the model (line 3)', 'b.dsl', 3]);
  assert.deepEqual(twoFiles('event order-placed { id }\n', LATER + 'event order-placed { id }\n'),
    ['b.dsl: event order-placed is declared twice (first in a.dsl on line 1); an event is declared once across the model (line 3)', 'b.dsl', 3]);
  assert.deepEqual(twoFiles(PLACE + '\nflow buy { place }\n', LATER + 'flow buy { place }\n'),
    ['b.dsl: flow buy is declared twice (first in a.dsl on line 6); a flow name is unique across the model (line 3)', 'b.dsl', 3]);
  assert.deepEqual(twoFiles('worker mailer\n\nworker mailer\n', 'worker other\n'),
    ['a.dsl: worker mailer is declared twice (first on line 1); a worker is declared once across the model (line 3)', 'a.dsl', 3], 'within one file, that file\'s own parse reports it, as for a read model');
});

test('#214 US2: a policy named like a command, read model or event in another file names both files and lines', () => {
  const policy = (name) => LATER + `policy ${name} = x-done { id } -> w -> go(id)\n`;
  const msg = (name, what, line) => [`b.dsl: Policy "${name}" has the same name as ${what} in a.dsl on line ${line}; give the policy another name (line 3)`, 'b.dsl', 3];
  assert.deepEqual(twoFiles(PLACE, policy('place')), msg('place', 'a command', 3));
  assert.deepEqual(twoFiles(PLACE + 'readmodel Totals(id) = [order-placed*(id)] => { id }\n', policy('Totals')), msg('Totals', 'a read model', 5));
  assert.deepEqual(twoFiles('event order-placed { id }\n' + PLACE, policy('order-placed')), msg('order-placed', 'an event declared', 1));
  assert.deepEqual(twoFiles(PLACE, policy('order-placed')), msg('order-placed', 'an event', 4));
});

test('a context written in two files is one context: one overview row and one map box, role and description by file order', () => {
  const { contexts } = require('../lib');
  const { BUILDERS } = require('../lib/diagram/system');
  const { model } = load(tmp({
    'a.dsl': 'context Cart {\n  description: The basket\n' + CMD.replace(/^/gm, '  ') + '}\n',
    'b.dsl': 'context Cart {\n  role: adapter\n  description: Ignored, the first file says it\n' + VIEW.replace(/^/gm, '  ') + '}\n',
  }));
  assert.deepEqual(contexts(model), [{ name: 'Cart', role: 'adapter', description: 'The basket', commands: 1, readmodels: 1, events: 1, uses: [], usedBy: [] }]);
  assert.deepEqual(BUILDERS.contextmap(model).nodes.map((n) => n.id), ['ctx:Cart']);
});
