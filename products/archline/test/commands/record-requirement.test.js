// RecordRequirement: a non-functional requirement is recorded as the event named for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideRecordRequirement } from '../../src/domain/commands/record-requirement.js';
import { initialState } from '../../src/domain/decider.js';
import { requirementNames, REQUIREMENTS } from '../../src/domain/requirements.js';
import { meta, refused, accepted, same } from '../support/decisions.js';

const record = (name, params) => decideRecordRequirement(initialState(), { type: 'RecordRequirement', name, params, ...meta }, meta);
// requirements.js writes these messages, so they are checked by kind, code and details only (spec 008, US1 AC2).
const paramsRefused = (r, params, label) => {
  assert.equal(r.ok, false, label);
  assert.deepEqual({ ...r.error, message: typeof r.error.message }, { kind: 'BusinessError', code: 'requirement-params-invalid', message: 'string', details: { params } }, label);
};

test('Given a new document When a valid requirement is recorded Then one requirement event with normalized params', () => {
  same(record('architecture-users-grown', { from_rps: '20', to_rps: 800 }), accepted({ name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 } }));
});

test('Given a new document When an unknown requirement is recorded Then requirement-unknown and no events', () => {
  same(record('nope', {}), refused('requirement-unknown', 'unknown requirement event: nope', { name: 'nope' }));
});

test('Given a new document When a name inherited from Object.prototype is recorded Then requirement-unknown and no events', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    same(record(name, {}), refused('requirement-unknown', `unknown requirement event: ${name}`, { name }));
  }
});

test('Given a new document When params are out of range Then requirement-params-invalid and no events', () => {
  paramsRefused(record('architecture-users-grown', { to_rps: -1 }), { to_rps: -1 });
});

test('Given a new document When params are missing Then they are read as empty and refused', () => {
  paramsRefused(record('architecture-users-grown', undefined), {});
});

test('every requirement rejects bad params with requirement-params-invalid and accepts its example', () => {
  for (const name of requirementNames()) {
    paramsRefused(record(name, {}), {}, name);
    assert.equal(record(name, REQUIREMENTS[name].example).ok, true, name);
  }
});

test('requirement event names follow entity-qualifier-verb with one concept per segment', () => {
  for (const name of requirementNames()) assert.match(name, /^architecture(-[a-z]+)+-(grown|increased|required|set|detected)$/);
  assert.equal(requirementNames().length, 5);
});
