import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, decide, evolve, replay } from '../src/domain/decider.js';
import { decideRecordRequirement } from '../src/domain/commands/record-requirement.js';
import { decideImportDraft } from '../src/domain/commands/import-draft.js';
import { decideUpdateModel } from '../src/domain/commands/update-model.js';
import { decideChangeStyle } from '../src/domain/commands/change-style.js';
import { decideChangePersistence } from '../src/domain/commands/change-persistence.js';
import { decideChangeTopology } from '../src/domain/commands/change-topology.js';
import { decideGroupServices } from '../src/domain/commands/group-services.js';
import { decideUngroupServices } from '../src/domain/commands/ungroup-services.js';
import { decideScaleService } from '../src/domain/commands/scale-service.js';
import { decideResetServiceScale } from '../src/domain/commands/reset-service-scale.js';
import { decideEditArch } from '../src/domain/commands/edit-arch.js';
import { meta, refused, same, key, contexts } from './support/decisions.js';

// Spec 008, US2 AC4: decide dispatches each command type to its slice, with meta built from the command.
const ROUTES = [
  ['RecordRequirement', decideRecordRequirement, { name: 'architecture-users-grown', params: { from_rps: 1, to_rps: 2 } }],
  ['ImportDraft', decideImportDraft, { source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] } }],
  ['UpdateModel', decideUpdateModel, { source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] } }],
  ['ChangeStyle', decideChangeStyle, { mode: 'request-response' }],
  ['ChangePersistence', decideChangePersistence, { persistence: 'state' }],
  ['ChangeTopology', decideChangeTopology, { topology: 'monolith' }],
  ['GroupServices', decideGroupServices, { label: 'Team', services: [key('orders'), key('shipping')], share: 'store' }],
  ['UngroupServices', decideUngroupServices, { groupId: 'nope' }],
  ['ScaleService', decideScaleService, { service: key('orders'), instances: 2 }],
  ['ResetServiceScale', decideResetServiceScale, { service: key('orders') }],
  ['EditArch', decideEditArch, { text: 'arch 1\n' }],
];

test('Given each command type When decide receives it Then it returns what that command\'s slice decides', () => {
  const ctx = contexts();
  for (const [type, decision, fields] of ROUTES) {
    const command = { type, ...meta, ...fields };
    same(decide(ctx, command), decision(ctx, command, meta));
  }
  assert.equal(ROUTES.length, 11);
});

test('any other command: command-unknown', () => {
  same(decide(initialState(), { ...meta, type: 'Explode' }), refused('command-unknown', 'unknown command: Explode', { type: 'Explode' }));
});

// Characterization (spec 008, US2 AC3): passes on the switch too; a lookup must not find inherited or coerced keys.
test('Given a command type inherited from Object.prototype, missing, or coercing to a known name When it is decided Then command-unknown', () => {
  for (const type of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    same(decide(initialState(), { ...meta, type, mode: 'eda' }), refused('command-unknown', `unknown command: ${type}`, { type }));
  }
  same(decide(initialState(), { ...meta, mode: 'eda' }), refused('command-unknown', 'unknown command: undefined', { type: undefined }));
  const type = { toString: () => 'ChangeStyle' };
  same(decide(initialState(), { ...meta, type, mode: 'request-response' }), refused('command-unknown', 'unknown command: ChangeStyle', { type }));
});

test('Given no command When it is decided Then it throws a TypeError, a programmer error', () => {
  assert.throws(() => decide(initialState(), null), TypeError);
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
