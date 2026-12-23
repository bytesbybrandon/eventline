import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, decide, evolve, replay, DRAFT_IMPORTED, STYLE_CHANGED, PERSISTENCE_CHANGED, TOPOLOGY_CHANGED, SERVICES_GROUPED, SERVICES_UNGROUPED, SERVICE_SCALED, SERVICE_SCALE_RESET, ARCH_EDITED } from '../src/domain/decider.js';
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
import { ARCH } from '../src/domain/arch/index.js';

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

// Issue #251: each event that changes the .arch text parses it once. parseArch runs every rule of every active
// module once per call, so a rule's call count is the parse count (as in codec.test.js).
test('Given each event that changes the .arch text When evolve folds it Then the text is parsed once', (t) => {
  const ctx = contexts();
  const grouped = evolve(ctx, { ...meta, name: SERVICES_GROUPED, label: 'Team', share: 'deployment', services: [key('orders'), key('shipping')] });
  const scaled = evolve(ctx, { ...meta, name: SERVICE_SCALED, service: key('orders'), instances: 3 });
  const cases = [
    [ctx, { name: DRAFT_IMPORTED, source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] } }],
    [ctx, { name: STYLE_CHANGED, mode: 'request-response' }],
    [ctx, { name: PERSISTENCE_CHANGED, persistence: 'state' }],
    [ctx, { name: TOPOLOGY_CHANGED, topology: 'monolith' }],
    [ctx, { name: SERVICES_GROUPED, label: 'Team', share: 'store', services: [key('orders'), key('shipping')] }],
    [grouped, { name: SERVICES_UNGROUPED, groupId: grouped.groupings[0].id }],
    [ctx, { name: SERVICE_SCALED, service: key('orders'), instances: 2 }],
    [scaled, { name: SERVICE_SCALE_RESET, service: key('orders') }],
    [ctx, { name: ARCH_EDITED, text: 'arch 1\nuses style, deploy\n\nstyle eda state monolith\n' }],
  ];
  const rule = mock.method(ARCH.modules[0].rules[0], 'check');
  t.after(() => rule.mock.restore());
  const parses = cases.map(([state, event]) => {
    rule.mock.resetCalls();
    evolve(state, { ...meta, ...event });
    return [event.name, rule.mock.callCount()];
  });
  assert.deepEqual(parses, cases.map(([, event]) => [event.name, 1]));
});

// Characterization (issue #251): passes on the switch too; any other event name, inherited or coerced ones
// included, is recorded as a requirement and leaves the text alone.
test('Given an event name inherited from Object.prototype or coercing to a known name When evolve folds it Then it is recorded as a requirement', () => {
  const state = initialState();
  const names = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', { toString: () => 'architecture-style-changed' }];
  for (const name of names) {
    const s = evolve(state, { id: 'e1', name, params: { a: 1 }, at: 't', mode: 'request-response' });
    assert.deepEqual(s.requirements, [{ id: 'e1', name, params: { a: 1 }, at: 't' }]);
    assert.equal(s.arch, state.arch);
    assert.equal(s.mode, state.mode);
  }
});
