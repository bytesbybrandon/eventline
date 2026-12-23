import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, decide, evolve, replay } from '../src/domain/decider.js';
import { requirementNames, REQUIREMENTS } from '../src/domain/requirements.js';

const cmd = (name, params) => ({ type: 'RecordRequirement', name, params, id: 'e1', at: 't1' });

test('Given a new document When a valid requirement is recorded Then one requirement event with normalized params', () => {
  const r = decide(initialState(), cmd('architecture-users-grown', { from_rps: '20', to_rps: 800 }));
  assert.deepEqual(r, { ok: true, value: [{ id: 'e1', at: 't1', name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 } }] });
});

test('Given a new document When an unknown requirement is recorded Then requirement-unknown and no events', () => {
  const r = decide(initialState(), cmd('nope', {}));
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'requirement-unknown');
  assert.equal(r.error.kind, 'BusinessError');
});

test('Given a new document When a name inherited from Object.prototype is recorded Then requirement-unknown and no events', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    const r = decide(initialState(), cmd(name, {}));
    assert.equal(r.ok, false, name);
    assert.equal(r.error.kind, 'BusinessError', name);
    assert.equal(r.error.code, 'requirement-unknown', name);
  }
});

test('every requirement rejects bad params with requirement-params-invalid and accepts its example', () => {
  for (const name of requirementNames()) {
    assert.equal(decide(initialState(), cmd(name, {})).error.code, 'requirement-params-invalid', name);
    assert.equal(decide(initialState(), cmd(name, REQUIREMENTS[name].example)).ok, true, name);
  }
});

test('requirement event names follow entity-qualifier-verb with one concept per segment', () => {
  for (const name of requirementNames()) assert.match(name, /^architecture(-[a-z]+)+-(grown|increased|required|set|detected)$/);
  assert.equal(requirementNames().length, 5);
});

test('Given eda When the style is changed to eda Then no events', () => {
  assert.deepEqual(decide(initialState(), { type: 'ChangeStyle', mode: 'eda' }), { ok: true, value: [] });
});

test('Given any document When an unknown style is requested Then mode-unknown', () => {
  assert.equal(decide(initialState(), { type: 'ChangeStyle', mode: 'mesh' }).error.code, 'mode-unknown');
});

test('Given recorded requirements When a draft is imported Then requirements and positions reset', () => {
  let s = evolve(initialState(), { id: 'e1', name: 'architecture-users-grown', params: { from_rps: 1, to_rps: 2 }, at: 't' });
  s = { ...s, positions: { x: { x: 1, y: 1 } } };
  s = evolve(s, { id: 'e2', name: 'architecture-draft-imported', source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] }, at: 't' });
  assert.deepEqual(s.requirements, []);
  assert.deepEqual(s.positions, {});
  assert.equal(s.draft.source.name, 'm');
});

test('replay is deterministic and pure', () => {
  const events = [
    { id: 'e1', name: 'architecture-users-grown', params: { from_rps: 1, to_rps: 800 }, at: 't' },
    { id: 'e2', name: 'architecture-style-changed', mode: 'request-response', at: 't' },
  ];
  const before = JSON.stringify(events);
  assert.deepEqual(replay(events), replay(events));
  assert.equal(JSON.stringify(events), before);
  assert.equal(replay(events).mode, 'request-response');
});
