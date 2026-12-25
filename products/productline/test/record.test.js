import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARCH } from 'archline-axi';
import { checkProject, modelName, sameText, fnv1a, isEmptyModel, validTimeline, turnOn, hide, freshArchitecture, fromArchline } from '../src/project/record.js';
import { parse } from './helpers.js';

test('a project is v 1; above 1 is newer, anything malformed is damaged', () => {
  assert.deepStrictEqual(checkProject({ v: 1 }), { ok: true });
  assert.deepStrictEqual(checkProject({ v: 2, screens: {} }), { ok: false, reason: 'newer' });
  for (const p of [null, [], {}, { v: 0 }, { v: 1, drawn: 3 }, { v: 1, architecture: { on: 'yes', rev: 1, text: '' } },
    { v: 1, architecture: { on: true, rev: 0, text: '' } }, { v: 1, architecture: { on: true, rev: 1, text: '', positions: { a: { x: 'l' } } } },
    { v: 1, architecture: { on: true, rev: 1, text: '', timeline: [{ id: 'x' }] } }]) {
    assert.deepStrictEqual(checkProject(p), { ok: false, reason: 'damaged' }, JSON.stringify(p));
  }
});

test('a drawn left while the text draws is not damage', () => {
  assert.deepStrictEqual(checkProject({ v: 1, drawn: 'system S {}', architecture: freshArchitecture() }), { ok: true });
});

test('a timeline is checked by archline: an entry with at as a number is refused', () => {
  const entry = { id: 'a', at: '2026-12-25T00:00:00.000Z', name: 'n', summary: null, lines: { added: [], removed: [] },
    changes: { nodesAdded: [], nodesChanged: [], nodesRemoved: [], groupsAdded: [], groupsRemoved: [], edgesAdded: 0, edgesRemoved: 0, edgesChanged: 0 } };
  assert.equal(validTimeline([]), true);
  assert.equal(validTimeline([entry]), true);
  assert.equal(validTimeline([{ ...entry, at: 5 }]), false);
  assert.equal(validTimeline(Array.from({ length: 101 }, (_, i) => ({ ...entry, id: `e${i}` }))), false);
  assert.equal(validTimeline('no'), false);
});

test('names, sameness and the fingerprint', () => {
  assert.equal(modelName('// x\nsystem Shop {}'), 'Shop');
  assert.equal(modelName(''), 'Untitled');
  assert.equal(sameText('a\r\nb\rc', 'a\nb\nc'), true);
  assert.equal(sameText('a', 'b'), false);
  assert.equal(fnv1a(''), '811c9dc5');
  assert.equal(fnv1a('a'), 'e40c292c');
});

test('text with no statements is an empty model', () => {
  for (const t of ['', '  \n', '// only a comment\n/* and a block */']) assert.equal(isEmptyModel(t, parse), true, t);
  assert.equal(isEmptyModel('system S {}', parse), false);
  assert.equal(isEmptyModel('x', () => { throw new Error('no'); }), false);
});

test('turning Architecture on creates its part once; hiding changes only on', () => {
  const r = { id: '1', name: 'S', text: '', rev: 1 };
  const on = turnOn(r);
  assert.deepStrictEqual(on.project, { v: 1, architecture: { on: true, rev: 1, text: DEFAULT_ARCH } });
  const moved = { ...on, project: { ...on.project, architecture: { ...on.project.architecture, positions: { a: { x: 1, y: 2 } } } } };
  const hidden = hide(moved);
  assert.deepStrictEqual(hidden.project.architecture, { ...moved.project.architecture, on: false });
  assert.deepStrictEqual(turnOn(hidden).project.architecture, moved.project.architecture);
  assert.equal(hide(r), r);
  assert.equal(r.project, undefined);
});

test('archline facts without a model become an Untitled project with an empty text', () => {
  assert.deepStrictEqual(fromArchline({ arch: DEFAULT_ARCH, source: null }), { name: 'Untitled', text: '', project: { v: 1, architecture: { on: true, rev: 1, text: DEFAULT_ARCH, positions: {}, timeline: [] } } });
});
