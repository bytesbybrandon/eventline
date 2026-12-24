// The decider (spec 008 and #251, over Dyad's 26 commands): decide dispatches to one slice per command, and evolve folds
// each event with one .arch parse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, decide, evolve, replay, DRAFT_IMPORTED, MODEL_UPDATED, STYLE_CHANGED, PERSISTENCE_CHANGED, TOPOLOGY_CHANGED, SERVICES_GROUPED, SERVICES_UNGROUPED, SERVICE_SCALED, SERVICE_SCALE_RESET, RUNTIME_SET, STORE_SET, STORE_REMOVED, PRIMARY_SET, CACHE_SET, DEFAULT_LOAD_SET, TARGET_SET, ZONES_SET, RESPONSE_TIME_SET, OPERATION_SET, CDN_SET, TENANCY_SET, FAILURE_SET, DEAD_LETTER_SET, WORKFLOW_SET, UNDO_SET, ARCH_EDITED } from '../src/domain/decider.js';
import { decideImportDraft } from '../src/domain/commands/import-draft.js';
import { decideUpdateModel } from '../src/domain/commands/update-model.js';
import { decideChangeStyle } from '../src/domain/commands/change-style.js';
import { decideChangePersistence } from '../src/domain/commands/change-persistence.js';
import { decideChangeTopology } from '../src/domain/commands/change-topology.js';
import { decideGroupServices } from '../src/domain/commands/group-services.js';
import { decideUngroupServices } from '../src/domain/commands/ungroup-services.js';
import { decideScaleService } from '../src/domain/commands/scale-service.js';
import { decideResetServiceScale } from '../src/domain/commands/reset-service-scale.js';
import { decideSetRuntime } from '../src/domain/commands/set-runtime.js';
import { decideSetStore } from '../src/domain/commands/set-store.js';
import { decideRemoveStore } from '../src/domain/commands/remove-store.js';
import { decideSetPrimary } from '../src/domain/commands/set-primary.js';
import { decideSetCache } from '../src/domain/commands/set-cache.js';
import { decideSetDefaultLoad } from '../src/domain/commands/set-default-load.js';
import { decideSetTarget } from '../src/domain/commands/set-target.js';
import { decideSetZones } from '../src/domain/commands/set-zones.js';
import { decideSetResponseTime } from '../src/domain/commands/set-response-time.js';
import { decideSetOperation } from '../src/domain/commands/set-operation.js';
import { decideSetCdn } from '../src/domain/commands/set-cdn.js';
import { decideSetTenancy } from '../src/domain/commands/set-tenancy.js';
import { decideSetFailure } from '../src/domain/commands/set-failure.js';
import { decideSetDeadLetter } from '../src/domain/commands/set-dead-letter.js';
import { decideSetWorkflow } from '../src/domain/commands/set-workflow.js';
import { decideSetUndo } from '../src/domain/commands/set-undo.js';
import { decideEditArch } from '../src/domain/commands/edit-arch.js';
import { MODULES } from '../src/domain/arch/extension.js';
import { api, readModelKey } from './support/archline.js';
import { meta, refused, same, key, contexts } from './support/decisions.js';

const rm = readModelKey('OrderStatus', contexts());
// Spec 008, US2 AC4: decide dispatches each command type to its slice, with meta built from the command.
const ROUTES = [
  ['ImportDraft', decideImportDraft, { source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] } }],
  ['UpdateModel', decideUpdateModel, { source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] } }],
  ['ChangeStyle', decideChangeStyle, { mode: 'request-response' }],
  ['ChangePersistence', decideChangePersistence, { persistence: 'state' }],
  ['ChangeTopology', decideChangeTopology, { topology: 'monolith' }],
  ['GroupServices', decideGroupServices, { label: 'Team', services: [key('orders'), key('shipping')], share: 'store' }],
  ['UngroupServices', decideUngroupServices, { groupId: 'nope' }],
  ['ScaleService', decideScaleService, { service: key('orders'), instances: 2 }],
  ['ResetServiceScale', decideResetServiceScale, { service: key('orders') }],
  ['SetRuntime', decideSetRuntime, { target: 'orders', on: 'functions' }],
  ['SetStore', decideSetStore, { label: 'Reads', readModels: [rm], replicas: 0 }],
  ['RemoveStore', decideRemoveStore, { storeId: 'nope' }],
  ['SetPrimary', decideSetPrimary, { target: key('orders'), replicas: 1 }],
  ['SetCache', decideSetCache, { readModel: rm, engine: 'redis' }],
  ['SetDefaultLoad', decideSetDefaultLoad, { scale: '800 rps' }],
  ['SetTarget', decideSetTarget, { target: '99.9%' }],
  ['SetZones', decideSetZones, { zones: 2 }],
  ['SetResponseTime', decideSetResponseTime, { slo: '200ms' }],
  ['SetOperation', decideSetOperation, { kind: 'C', operation: 'placeOrder', scale: '10 rps' }],
  ['SetCdn', decideSetCdn, { readModel: rm, on: true }],
  ['SetTenancy', decideSetTenancy, { model: 'shared', field: 'tenantId' }],
  ['SetFailure', decideSetFailure, { kind: 'C', operation: 'placeOrder', onFailure: 'fail-open' }],
  ['SetDeadLetter', decideSetDeadLetter, { after: 3 }],
  ['SetWorkflow', decideSetWorkflow, { workflow: 'placeOrder', style: 'orchestrated' }],
  ['SetUndo', decideSetUndo, { command: 'placeOrder', by: 'none' }],
  ['EditArch', decideEditArch, { text: 'arch 1\n' }],
];

test('Given each command type When decide receives it Then it returns what that command\'s slice decides', () => {
  const ctx = contexts();
  for (const [type, decision, fields] of ROUTES) {
    const command = { type, ...meta, ...fields };
    same(decide(ctx, command), decision(ctx, command, meta));
  }
  assert.equal(ROUTES.length, 26);
});

test('any other command: command-unknown', () => {
  same(decide(initialState(), { ...meta, type: 'Explode' }), refused('command-unknown', 'unknown command: Explode', { type: 'Explode' }));
});

// Characterization (spec 008, US2 AC3): a lookup must not find inherited or coerced keys.
test('Given a command type inherited from Object.prototype, missing, or coercing to a known name When it is decided Then command-unknown', () => {
  for (const type of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'RecordRequirement']) {
    same(decide(initialState(), { ...meta, type, mode: 'eda' }), refused('command-unknown', `unknown command: ${type}`, { type }));
  }
  same(decide(initialState(), { ...meta, mode: 'eda' }), refused('command-unknown', 'unknown command: undefined', { type: undefined }));
  const type = { toString: () => 'ChangeStyle' };
  same(decide(initialState(), { ...meta, type, mode: 'request-response' }), refused('command-unknown', 'unknown command: ChangeStyle', { type }));
});

test('Given no command When it is decided Then it throws a TypeError, a programmer error', () => {
  assert.throws(() => decide(initialState(), null), TypeError);
});

test('Given positions and a timeline When a draft is imported Then both reset', () => {
  let s = { ...api.setZones(initialState(), 2), positions: { x: { x: 1, y: 1 } } };
  assert.equal(s.history.length, 1);
  s = evolve(s, { id: 'e2', name: DRAFT_IMPORTED, source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] }, at: 't' });
  assert.deepEqual(s.positions, {});
  assert.deepEqual(s.history, []);
  assert.equal(s.draft.source.name, 'm');
});

test('replay is deterministic and pure, and adds no timeline entry', () => {
  const events = [
    { id: 'e1', name: ZONES_SET, zones: 3, at: 't' },
    { id: 'e2', name: STYLE_CHANGED, mode: 'request-response', at: 't' },
  ];
  const before = JSON.stringify(events);
  assert.deepEqual(replay(events), replay(events));
  assert.equal(JSON.stringify(events), before);
  assert.equal(replay(events).mode, 'request-response');
  assert.equal(replay(events).zones, 3);
  assert.deepEqual(replay(events).history, []);
});

// Issue #251: each event that changes the .arch text parses it once. Every parse runs each check of the style module
// once, so a counting check counts the parses.
function countParses(t) {
  const checks = MODULES[0].checks;
  const original = checks[0];
  let parses = 0;
  checks[0] = (...a) => { parses++; return original(...a); };
  t.after(() => { checks[0] = original; });
  return { reset: () => { parses = 0; }, get count() { return parses; } };
}

test('Given each event When evolve folds it Then the .arch text is parsed once', (t) => {
  const ctx = contexts();
  const grouped = api.group(ctx, 'Team', ['Orders', 'Shipping'], 'deployment');
  const scaled = api.scale(ctx, key('orders'), 3);
  const stored = api.setStore(ctx, { label: 'Reads', readModels: [rm], kind: null, shard: null, replicas: 0 });
  const cases = [
    [ctx, { name: DRAFT_IMPORTED, source: { kind: 'eventline', name: 'm' }, draft: { nodes: [] } }],
    [ctx, { name: MODEL_UPDATED, source: ctx.draft.source, draft: ctx.draft }],
    [ctx, { name: STYLE_CHANGED, mode: 'request-response' }],
    [ctx, { name: PERSISTENCE_CHANGED, persistence: 'state' }],
    [ctx, { name: TOPOLOGY_CHANGED, topology: 'monolith' }],
    [ctx, { name: SERVICES_GROUPED, label: 'Team', share: 'store', services: [key('orders'), key('shipping')] }],
    [grouped, { name: SERVICES_UNGROUPED, groupId: grouped.groupings[0].id }],
    [ctx, { name: SERVICE_SCALED, service: key('orders'), instances: 2 }],
    [scaled, { name: SERVICE_SCALE_RESET, service: key('orders') }],
    [ctx, { name: RUNTIME_SET, target: 'orders', label: 'Orders', on: 'functions' }],
    [ctx, { name: STORE_SET, storeId: 'reads', label: 'Reads', names: ['OrderStatus'], kind: null, shard: null, replicas: 0 }],
    [stored, { name: STORE_REMOVED, storeId: 'reads' }],
    [ctx, { name: PRIMARY_SET, target: key('orders'), label: 'Orders', kind: null, shard: null, replicas: 1, relay: null }],
    [ctx, { name: CACHE_SET, readModel: rm, label: 'OrderStatus', cache: { engine: 'redis', ttl: null } }],
    [ctx, { name: DEFAULT_LOAD_SET, scale: '800 rps' }],
    [ctx, { name: TARGET_SET, target: 99.9 }],
    [ctx, { name: ZONES_SET, zones: 2 }],
    [ctx, { name: RESPONSE_TIME_SET, slo: '<200ms' }],
    [api.setDefaultLoad(ctx, '800 rps'), { name: OPERATION_SET, kind: 'C', operation: 'placeOrder', scale: '10 rps', consistency: null }],
    [ctx, { name: CDN_SET, readModel: rm, label: 'OrderStatus', cdn: { ttl: null, hit: null } }],
    [ctx, { name: TENANCY_SET, tenancy: { model: 'shared', field: 'tenantId', dedicated: [] } }],
    [ctx, { name: FAILURE_SET, kind: 'C', operation: 'placeOrder', options: [{ name: 'fail-open', args: null }] }],
    [ctx, { name: DEAD_LETTER_SET, after: 3 }],
    [ctx, { name: WORKFLOW_SET, workflow: 'placeOrder', style: 'orchestrated' }],
    [ctx, { name: UNDO_SET, command: 'placeOrder', by: 'none' }],
    [ctx, { name: ARCH_EDITED, text: 'arch 1\nuses style, deploy\n\nstyle eda state monolith\n' }],
  ];
  const parses = countParses(t);
  const counts = cases.map(([state, event]) => {
    parses.reset();
    evolve(state, { ...meta, ...event });
    return [event.name, parses.count];
  });
  assert.deepEqual(counts, cases.map(([, event]) => [event.name, 1]));
  assert.equal(cases.length, 26);
});

// Characterization: any other event name, inherited or coerced ones included, leaves the state as it is, as in Dyad.
test('Given an event name inherited from Object.prototype, coercing to a known name, or a requirement When evolve folds it Then the state is unchanged', () => {
  const state = initialState();
  const names = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'architecture-users-grown', { toString: () => STYLE_CHANGED }];
  for (const name of names) assert.equal(evolve(state, { id: 'e1', name, at: 't', mode: 'request-response' }), state);
});
