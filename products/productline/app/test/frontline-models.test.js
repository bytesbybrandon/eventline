// Spec 082: frontline's saved models over eventline's store and session, with a browser storage that can fill up and two tabs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { NEW, createModels, fileName, ownStorage, theirKey, tokenBox } from '../src/lib/frontline-models.ts';
import { openGaps } from '../src/lib/frontline-gaps.ts';
import { settle } from '../src/lib/frontline-fix.ts';
import { runFrontline } from '../src/lib/frontline.ts';
import { readTokens } from '../src/lib/frontline-design.ts';

// From the repository root, for the workspace package's own files, as products/productline/test/helpers.js does.
const require = createRequire(new URL('../../../../package.json', import.meta.url));
const eventline = path.dirname(require.resolve('eventline-axi/package.json'));
const { createStore, uuidv7, modelName } = require(path.join(eventline, 'site/app/store.js'));
const { createSession, acceptImport } = require(path.join(eventline, 'site/app/session.js'));
const starter = fs.readFileSync(new URL('../src/examples/frontline/starter.dsl', import.meta.url), 'utf8');
const examples = { billing: 'system Billing { }\n', 'tool-library': 'system ToolLibrary { }\n' };
const look = (hex) => `{ "color": { "accent": { "$value": "${hex}" } } }`;
const exampleTokens = { billing: look('#0a6349') };
const bytes = (s) => new TextEncoder().encode(s);

const browser = (start = {}) => {
  const all = new Map(Object.entries(start));
  return {
    all, full: false,
    getItem: (k) => all.get(k) ?? null,
    setItem(k, v) { if (this.full) throw new Error('full'); all.set(k, v); },
    removeItem: (k) => all.delete(k),
    key: (i) => [...all.keys()][i] ?? null,
    get length() { return all.size; },
  };
};
let clock = 0;
function tab(box, at = null, landing = null) {
  const store = createStore(ownStorage(box), { now: () => ++clock, uuid: () => uuidv7(++clock, (n) => crypto.getRandomValues(new Uint8Array(n))) });
  let job = null;
  const m = createModels({
    store, createSession, modelName, acceptImport, examples, starter, exampleTokens, readTokens, tokens: tokenBox(box),
    schedule: (fn) => { job = fn; return () => { job = null; }; },
    takeLanding: () => { const was = landing; landing = null; return was; },
    onChange: () => {},
  });
  m.start(at);
  return Object.assign(m, { names: () => m.list().map((r) => r.name), wait: () => job?.(), textOf: (id) => store.get(id)?.text });
}

test('the starter draws one screen with two gaps the panel can close, and no error (FR-002)', () => {
  let text = starter;
  let r = runFrontline(text);
  assert.deepEqual(r.drawn.map((s) => s.name), ['NotesPage']);
  assert.equal(r.counts.errors + r.counts.warnings + r.counts.gaps, 0);
  assert.equal(r.counts.coverage, 2);
  while (openGaps(r).length) {
    const done = settle(text, r, openGaps(r)[0], { words: 'Say something.' });
    assert.ok(done.ok);
    r = runFrontline((text = done.text));
  }
  assert.equal(r.counts.coverage, 0);
});

test("frontline sees and touches only its own keys (FR-011)", () => {
  const theirs = { 'eventline.app.v1.index': '["x"]', 'eventline.app.v1.model.x': '{"name":"x"}', 'archline.doc': '1' };
  const box = browser(theirs);
  const m = tab(box);
  assert.deepEqual(m.names(), []);
  m.type('mine');
  assert.deepEqual(m.names(), ['tool-library copy']);
  for (const [k, v] of Object.entries(theirs)) assert.equal(box.all.get(k), v);
  assert.ok([...box.all.keys()].every((k) => k in theirs || k.startsWith('frontline.app.v1.')));
  assert.equal(theirKey('eventline.app.v1.model.x'), null);
  assert.equal(theirKey(null), null);
});

test('the first change to an example makes a copy at once, and the example stays as it ships (FR-007)', () => {
  const box = browser();
  const m = tab(box, 'billing');
  const { key } = m.view;
  assert.deepEqual([m.view.at, m.view.name, m.view.example], ['billing', 'billing', true]);
  m.type('changed');
  assert.deepEqual([m.view.name, m.view.example, m.view.key], ['billing copy', false, key]);
  assert.equal(tab(box, m.view.at).view.text, 'changed');
  assert.equal(tab(box).view.at, m.view.at, 'the model open last opens (FR-009)');
  m.pick('billing');
  assert.equal(m.view.text, examples.billing);
  assert.notEqual(m.view.key, key);
  m.type('again');
  assert.deepEqual(m.names(), ['billing copy', 'billing copy']);
});

test('a copy whose text is the example again is dropped, also after a reload, unless it has a name (FR-007)', () => {
  const box = browser();
  let m = tab(box, 'billing');
  m.type('changed');
  m.type(examples.billing);
  assert.deepEqual([m.view.at, m.view.example, m.names()], ['billing', true, []]);
  m.type('one');
  m.type('two'); // not saved yet
  m.type(examples.billing);
  assert.deepEqual(m.names(), []);
  m.type('kept');
  m = tab(box, m.view.at);
  m.type(examples.billing);
  assert.deepEqual([m.view.at, m.names()], ['billing', []]);
  m.type('mine');
  m.rename('Ours');
  m.type(examples.billing);
  m.wait();
  assert.deepEqual([m.view.name, m.names()], ['Ours', ['Ours']]);
});

test('a new model is kept from its first change or its first name (FR-002)', () => {
  const m = tab(browser());
  m.pick(NEW);
  assert.deepEqual([m.view.at, m.view.name, m.view.text, m.names()], [NEW, 'Notes', starter, []]);
  m.rename('  Diary ');
  assert.deepEqual([m.view.name, m.view.text, m.names()], ['Diary', starter, ['Diary']]);
  m.rename('');
  assert.equal(m.view.name, 'Notes');
  m.pick(NEW);
  m.type('');
  assert.equal(m.names().length, 2);
});

test("the landing page's edit is kept once as a copy (FR-007)", () => {
  const box = browser();
  const m = tab(box, 'tool-library', 'edited there');
  assert.deepEqual([m.view.name, m.view.text], ['tool-library copy', 'edited there']);
  m.pick('tool-library');
  assert.deepEqual([m.view.example, m.names()], [true, ['tool-library copy']]);
  assert.deepEqual(tab(browser(), 'tool-library', examples['tool-library']).names(), []);
});

test('files become models, the first opens, and a refused one is named with its reason (FR-003, FR-004)', () => {
  const m = tab(browser());
  m.add([{ name: 'a.dsl', bytes: bytes('A\r\nB') }, { name: 'b.TXT', bytes: bytes('B') }, { name: 'e.dsl', bytes: bytes('') }, { name: 'p.png', bytes: bytes('x') }, { name: 'z.dsl', bytes: new Uint8Array([0, 1]) }, { name: 'big.dsl', bytes: new Uint8Array(400001).fill(65) }]);
  assert.deepEqual([m.view.name, m.view.text, m.names().sort()], ['a', 'A\nB', ['a', 'b']]);
  assert.equal(m.view.said, '2 models were added. e.dsl was not opened, because it is empty. p.png was not opened, because it is not a .dsl, .txt or .json file. z.dsl was not opened, because it is not text. big.dsl was not opened, because it is larger than 400 kB.');
  const { at } = m.view;
  m.add([{ name: 'e.dsl', bytes: bytes('') }]);
  assert.equal(m.view.at, at);
});

test('Delete can be undone until another delete, also after another model opens (FR-010)', () => {
  const m = tab(browser());
  m.add([{ name: 'one.dsl', bytes: bytes('1') }]);
  const one = m.view.at;
  m.add([{ name: 'two.dsl', bytes: bytes('2') }]);
  const two = m.view.at;
  m.remove(two);
  assert.deepEqual([m.view.at, m.view.gone], [one, 'two']);
  m.pick('billing');
  m.type('x');
  assert.equal(m.view.gone, 'two');
  m.restore();
  assert.deepEqual([m.view.at, m.view.text, m.view.gone], [two, '2', null]);
  m.remove(one);
  assert.deepEqual([m.view.at, m.view.gone], [two, 'one']);
  m.restore();
  assert.equal(m.view.at, two);
  for (const r of m.list()) m.remove(r.id);
  assert.deepEqual([m.view.at, m.view.gone !== null], ['tool-library', true]);
  m.remove('nothing');
  assert.equal(m.view.said, 'The model could not be deleted.');
});

test('two tabs: one follows the other, and when both change it neither text is lost (FR-012)', () => {
  const box = browser();
  const a = tab(box, 'billing');
  a.type('start');
  const b = tab(box, a.view.at);
  a.type('from a'); a.wait(); b.elsewhere();
  assert.equal(b.view.text, 'from a');
  a.type('a2'); b.type('b2'); a.wait(); b.wait();
  assert.deepEqual([b.view.status, b.atRisk(), b.view.text], ['conflict', true, 'b2']);
  b.keepMine();
  assert.deepEqual(b.list().map((r) => b.textOf(r.id)).sort(), ['a2', 'b2']);
  a.elsewhere();
  a.remove(a.view.at); b.elsewhere();
  assert.equal(b.view.status, 'deleted');
  b.saveAsNew();
  assert.deepEqual([b.view.status, b.view.text], ['saved', 'b2']);
});

test('with storage full the text stays on the page and at risk, and is kept when there is room (FR-012)', () => {
  const box = browser();
  const m = tab(box, 'billing');
  box.full = true;
  m.type('precious');
  assert.deepEqual([m.view.status, m.view.text, m.atRisk()], ['failed', 'precious', true]);
  m.rename('Mine');
  assert.deepEqual([m.view.status, m.view.name, m.view.text], ['failed', 'Mine', 'precious']);
  box.full = false;
  m.type('precious!'); m.wait();
  assert.deepEqual([m.view.status, m.names()], ['saved', ['Mine']]);
  box.full = true;
  m.rename('Other');
  assert.equal(m.view.said, 'This browser could not keep the new name.');
  m.add([{ name: 'a.dsl', bytes: bytes('A') }, { name: 'b.dsl', bytes: bytes('B') }]);
  assert.deepEqual([m.view.name, m.view.text, m.view.status], ['a', 'A', 'failed']);
  assert.match(m.view.said, /b was not opened, because this browser can't keep more models\./);
  box.full = false;
  m.remove(m.list()[0].id);
  box.full = true;
  m.restore();
  assert.match(m.view.said, /no room to bring Mine back/);
});

test('an address this browser does not have opens an example and says why (FR-008)', () => {
  const m = tab(browser(), 'constructor');
  assert.equal(m.view.at, 'tool-library');
  assert.match(m.view.said, /does not have that model/);
});

test('a downloaded file has a name every system takes', () => {
  assert.equal(fileName('a/b: "c"?'), 'a-b- -c-.dsl');
  assert.equal(fileName('..'), 'model.dsl');
});

/* ---------- tokens files (spec 083) ---------- */

const json = (text, name = 'brand.json') => ({ name, bytes: bytes(text) });
const tokenKeys = (box) => [...box.all.keys()].filter((k) => k.includes('.tokens.'));

test('a tokens file is kept with its model, byte for byte, and one opened on an example makes a copy (FR-010, FR-011)', () => {
  const box = browser();
  const m = tab(box, 'tool-library');
  assert.equal(m.view.tokens, null);
  const text = `\uFEFF${look('#112233')}\r\n`;
  assert.equal(m.add([json(text)]), true);
  assert.deepEqual([m.view.name, m.view.example, m.view.tokens, m.view.tokensKept], ['tool-library copy', false, text, true]);
  const { at } = m.view;
  assert.equal(tab(box, at).view.tokens, text);
  // The text is the example's, and the copy stays for its tokens.
  m.type('more');
  m.type(examples['tool-library']);
  m.flush();
  assert.equal(m.view.at, at);
  m.pick('billing');
  assert.equal(m.view.tokens, exampleTokens.billing);
  m.pick(at);
  assert.equal(m.view.tokens, text);
});

test("a copy takes its example's own tokens, and goes when it has nothing of its own (FR-011, FR-012)", () => {
  const box = browser();
  const m = tab(box, 'billing');
  assert.equal(m.view.tokens, exampleTokens.billing);
  m.type('mine');
  assert.equal(tab(box, m.view.at).view.tokens, exampleTokens.billing);
  m.type(examples.billing);
  assert.deepEqual([m.view.at, m.names(), tokenKeys(box)], ['billing', [], []]);
  // Removing the example's own tokens makes a copy, and Undo leaves nothing behind.
  m.setTokens(null);
  assert.deepEqual([m.names(), m.view.tokens, m.view.tokensGone], [['billing copy'], null, true]);
  assert.equal(tab(box, m.view.at).view.tokens, null);
  m.undoTokens();
  assert.deepEqual([m.view.at, m.view.tokens, m.names(), tokenKeys(box)], ['billing', exampleTokens.billing, [], []]);
});

test('Remove offers Undo until another model or file opens (FR-010)', () => {
  const box = browser();
  const m = tab(box, NEW);
  m.add([json(look('#112233'))]);
  const { at } = m.view;
  m.setTokens(null);
  assert.deepEqual(tokenKeys(box), []);
  m.type('typed after');
  m.undoTokens();
  assert.equal(tab(box, at).view.tokens, look('#112233'));
  m.setTokens(null);
  m.pick('billing');
  assert.equal(m.view.tokensGone, false);
  m.undoTokens();
  assert.equal(m.view.tokens, exampleTokens.billing);
});

test('a deleted model takes its tokens with it, and Undo brings both back (FR-010)', () => {
  const box = browser();
  const m = tab(box, NEW);
  m.add([json(look('#112233'))]);
  const { at } = m.view;
  m.remove(at);
  assert.deepEqual([tokenKeys(box), m.view.at], [[], 'tool-library']);
  m.restore();
  assert.deepEqual([m.view.at, m.view.tokens], [at, look('#112233')]);
  m.pick('billing');
  m.remove(at);
  box.full = true;
  m.restore();
  assert.match(m.view.said, /no room/);
  assert.deepEqual(m.names(), []);
  box.full = false;
  m.restore();
  m.pick(at);
  assert.equal(m.view.tokens, look('#112233'));
});

test('a wrong tokens file changes nothing and names every problem (FR-007, FR-008)', () => {
  const box = browser();
  const m = tab(box, 'billing');
  const refused = (file) => { assert.equal(m.add([file]), false); assert.equal(m.view.tokens, exampleTokens.billing); return m.view.wrong; };
  const two = refused(json('{ "color": { "accent": { "$value": "red" }, "text": { "$value": 3 } } }'));
  assert.equal(two.file, 'brand.json');
  assert.deepEqual(two.problems.map((p) => p.split(' ')[0]).sort(), ['color.accent', 'color.text']);
  assert.match(refused(json('not json')).problems[0], /not JSON/);
  assert.match(refused(json(' '.repeat(400_001))).problems[0], /400 kB/);
  assert.match(refused({ name: 'x.json', bytes: new Uint8Array([0xff, 0xfe, 0x7b, 0]) }).problems[0], /not text/);
  assert.deepEqual([m.names(), tokenKeys(box)], [[], []]);
  m.add([json(look('#112233')), json(look('#445566'), 'b.json')]);
  assert.match(m.view.said, /Drop one/);
  assert.deepEqual([m.view.tokens, m.view.wrong], [exampleTokens.billing, null]);
});

test('a model and a tokens file dropped together belong together', () => {
  const box = browser();
  const m = tab(box, 'billing');
  assert.equal(m.add([json(look('#112233')), { name: 'mine.dsl', bytes: bytes('system Mine { }') }]), true);
  assert.deepEqual([m.view.name, m.view.tokens, m.names()], ['mine', look('#112233'), ['mine']]);
  assert.equal(tab(box, m.view.at).view.tokens, look('#112233'));
});

test('two tabs: new tokens arrive at once, and a model deleted elsewhere keeps its tokens here (edge cases)', () => {
  const box = browser();
  const a = tab(box, NEW);
  a.add([json(look('#112233'))]);
  const { at } = a.view;
  const b = tab(box, at);
  a.add([json(look('#445566'))]);
  b.elsewhere();
  assert.equal(b.view.tokens, look('#445566'));
  a.remove(at);
  b.elsewhere();
  assert.deepEqual([b.view.status, b.view.tokens], ['deleted', look('#445566')]);
  b.setTokens(look('#778899'));
  assert.deepEqual(tokenKeys(box), []);
  b.saveAsNew();
  assert.notEqual(b.view.at, at);
  assert.equal(tab(box, b.view.at).view.tokens, look('#778899'));
});

test('with storage full the tokens are used and said not to be kept, and are kept when there is room (edge case)', () => {
  const box = browser();
  const m = tab(box, 'tool-library');
  box.full = true;
  m.add([json(look('#112233'))]);
  assert.deepEqual([m.view.tokens, m.view.tokensKept, m.view.status], [look('#112233'), false, 'failed']);
  box.full = false;
  m.type('again');
  m.wait();
  assert.equal(m.view.tokensKept, true);
  assert.equal(tab(box, m.view.at).view.tokens, look('#112233'));
  // Another model's tokens are never written under this one.
  const { at } = m.view;
  m.pick('billing');
  m.type('b');
  assert.equal(tab(box, at).view.tokens, look('#112233'));
  assert.equal(tab(box, m.view.at).view.tokens, exampleTokens.billing);
});
