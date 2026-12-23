// Phase 0 tests of spec 009 (Appendix A, ENGINE-CHANGES "Suggested new tests": decider; target test/commands/*.test.js), written to Dyad's engine at e073b39. They are todo on archline's engine until the
// phase named in each, and run as real tests on Dyad's through scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, parse, todo, fixture, labels, count, messages } from '../support/dyad-engine.js';
import { dyadApi, serviceKey, readModelKey } from '../support/dyad-api.js';

const PHASE2 = todo('phase 2');
const api = () => dyadApi(engine, parse);
const micro = (a, name = 'twitter-pure') => a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'microservices'), fixture(name), name);
const monolith = (a, name = 'twitter-pure') => a.importInto(a.baseline(), fixture(name), name);

const PHASE3_B7 = todo('phase 2; B7 renames the event in phase 3');
const PHASE3_B11 = todo('phase 2; B11 makes it a no-op in phase 3');
let n = 0;
const decide = (state, command) => engine.decide(state, { ...command, id: `d${++n}`, at: 't' });
const events = (state, command) => {
  const r = decide(state, command);
  assert.ok(r.ok, r.ok ? '' : `${r.error.code}: ${r.error.message}`);
  return r.value.map((e) => e.name);
};
const code = (state, command) => {
  const r = decide(state, command);
  assert.equal(r.ok, false, `${command.type} was accepted`);
  return r.error.code;
};

// A document with every kind of element the commands name: contexts in microservices, a store, a workflow.
function documents() {
  const a = api();
  const ctx = micro(a, 'contexts');
  const grouped = a.group(ctx, 'Pair', ['Orders', 'Payments'], 'store');
  const stored = a.setStore(ctx, { label: 'Reads', readModels: [readModelKey('OrderStatus')], kind: 'document', shard: null, replicas: 0 });
  return { a, ctx, grouped, stored, draft: a.draftOf(fixture('contexts'), 'contexts') };
}

// Each command with its event (spec Appendix A), on a document where it changes something.
test('each command records its event', { todo: PHASE2 }, () => {
  const { ctx, stored, draft } = documents();
  const a = api();
  const scaled = a.scale(ctx, serviceKey('Orders'), 3);
  const rows = [
    [a.baseline(), { type: 'ImportDraft', ...draft }, 'architecture-draft-imported'],
    [ctx, { type: 'UpdateModel', ...draft }, 'architecture-model-updated'],
    [ctx, { type: 'ChangeStyle', mode: 'request-response' }, 'architecture-style-changed'],
    [ctx, { type: 'ChangePersistence', persistence: 'state' }, 'architecture-persistence-changed'],
    [ctx, { type: 'ChangeTopology', topology: 'serverless' }, 'architecture-topology-changed'],
    [ctx, { type: 'GroupServices', label: 'Pair', services: [serviceKey('Orders'), serviceKey('Payments')], share: 'store' }, 'architecture-services-grouped'],
    [documents().grouped, { type: 'UngroupServices', groupId: 'pair' }, 'architecture-services-ungrouped'],
    [ctx, { type: 'ScaleService', service: serviceKey('Orders'), instances: 3 }, 'architecture-service-scaled'],
    [scaled, { type: 'ResetServiceScale', service: serviceKey('Orders') }, 'architecture-service-scale-reset'],
    [ctx, { type: 'SetRuntime', target: 'orders', on: 'functions' }, 'architecture-runtime-set'],
    [ctx, { type: 'SetStore', label: 'Reads', readModels: [readModelKey('OrderStatus')], kind: 'document', shard: null, replicas: 0 }, 'architecture-store-set'],
    [stored, { type: 'RemoveStore', storeId: 'reads' }, 'architecture-store-removed'],
    [ctx, { type: 'SetPrimary', target: serviceKey('Orders'), kind: 'relational', shard: null, replicas: 1 }, 'architecture-primary-set'],
    [ctx, { type: 'SetCache', readModel: readModelKey('OrderStatus'), engine: 'redis', ttl: '5m' }, 'architecture-cache-set'],
    [ctx, { type: 'SetCdn', readModel: readModelKey('OrderStatus'), on: true, ttl: '60s' }, 'architecture-cdn-set'],
    [ctx, { type: 'SetTenancy', model: 'shared', field: 'orderId' }, 'architecture-tenancy-set'],
    [ctx, { type: 'SetDefaultLoad', scale: '800 rps' }, 'architecture-default-load-set'],
    [ctx, { type: 'SetTarget', target: '99.99%' }, 'architecture-target-set'],
    [ctx, { type: 'SetZones', zones: 3 }, 'architecture-zones-set'],
    [ctx, { type: 'SetOperation', kind: 'C', operation: 'placeOrder', scale: '1k rps', consistency: 'PA/EL' }, 'architecture-operation-set'],
    [ctx, { type: 'SetFailure', kind: 'C', operation: 'placeOrder', onFailure: 'fail-closed', timeout: '2s' }, 'architecture-failure-set'],
    [ctx, { type: 'SetWorkflow', workflow: 'placeOrder', style: 'orchestrated' }, 'architecture-workflow-set'],
    [ctx, { type: 'SetUndo', command: 'placeOrder', by: 'none' }, 'architecture-undo-set'],
    [ctx, { type: 'EditArch', text: `${ctx.arch}// a note\n` }, 'architecture-text-edited'],
  ];
  for (const [state, command, name] of rows) assert.deepEqual(events(state, command), [name], command.type);
});

test('the two events B7 renames keep Dyad\'s names', { todo: PHASE3_B7 }, () => {
  const { ctx } = documents();
  assert.deepEqual(events(ctx, { type: 'SetDeadLetter', after: 3 }), ['architecture-dead-letter-set']);
  assert.deepEqual(events(ctx, { type: 'SetResponseTime', slo: '100ms p99' }), ['architecture-response-time-set']);
});

test('commands that would change nothing record nothing', { todo: PHASE2 }, () => {
  const { ctx } = documents();
  const rows = [
    { type: 'ChangeStyle', mode: 'eda' },
    { type: 'ChangePersistence', persistence: 'event-sourced' },
    { type: 'ChangeTopology', topology: 'microservices' },
    { type: 'ResetServiceScale', service: serviceKey('Orders') },
    { type: 'SetRuntime', target: 'orders', on: 'containers' },
    { type: 'SetTarget', target: '' },
    { type: 'SetZones', zones: null },
    { type: 'SetResponseTime', slo: '' },
    { type: 'EditArch', text: ctx.arch },
  ];
  for (const command of rows) assert.deepEqual(events(ctx, command), [], command.type);
});

test('scaling to the count already fixed records nothing', { todo: PHASE2 }, () => {
  const { a, ctx } = documents();
  assert.deepEqual(events(a.scale(ctx, serviceKey('Orders'), 3), { type: 'ScaleService', service: serviceKey('Orders'), instances: 3 }), []);
});

test('an identical model update still records an event', { todo: PHASE3_B11 }, () => {
  const { ctx, draft } = documents();
  assert.deepEqual(events(ctx, { type: 'UpdateModel', ...draft }), ['architecture-model-updated']);
});

// Every failure code of spec Appendix A, with a command that gets it.
test('each failure code', { todo: PHASE2 }, () => {
  const { a, ctx, grouped, stored, draft } = documents();
  const svc = serviceKey('Orders');
  const rm = readModelKey('OrderStatus');
  const store = (over) => ({ type: 'SetStore', label: 'More', readModels: [rm], kind: null, shard: null, replicas: 0, ...over });
  const primary = (over) => ({ type: 'SetPrimary', target: svc, kind: null, shard: null, replicas: 0, ...over });
  const rows = [
    [a.baseline(), { type: 'UpdateModel', ...draft }, 'model-missing'],
    [ctx, { type: 'ChangeStyle', mode: 'batch' }, 'mode-unknown'],
    [ctx, { type: 'ChangePersistence', persistence: 'files' }, 'persistence-unknown'],
    [ctx, { type: 'ChangeTopology', topology: 'mesh' }, 'topology-unknown'],
    [ctx, { type: 'GroupServices', label: 'X', services: [svc, serviceKey('Payments')], share: 'cpu' }, 'share-unknown'],
    [ctx, { type: 'GroupServices', label: '  ', services: [svc, serviceKey('Payments')], share: 'store' }, 'grouping-label-invalid'],
    [grouped, { type: 'GroupServices', label: 'Pair', services: [serviceKey('Shipping'), svc], share: 'store' }, 'grouping-label-taken'],
    [ctx, { type: 'GroupServices', label: 'X', services: [svc], share: 'store' }, 'grouping-too-small'],
    [ctx, { type: 'GroupServices', label: 'X', services: [svc, serviceKey('Ghost')], share: 'store' }, 'service-unknown'],
    [grouped, { type: 'GroupServices', label: 'Other', services: [svc, serviceKey('Shipping')], share: 'store' }, 'service-already-grouped'],
    [ctx, { type: 'UngroupServices', groupId: 'nothing' }, 'grouping-unknown'],
    [ctx, { type: 'ScaleService', service: serviceKey('Ghost'), instances: 2 }, 'service-unknown'],
    [ctx, { type: 'ScaleService', service: svc, instances: 0 }, 'instances-invalid'],
    [ctx, { type: 'SetRuntime', target: 'ghost', on: 'functions' }, 'run-target-unknown'],
    [ctx, { type: 'SetRuntime', target: 'orders', on: 'vms' }, 'runtime-unknown'],
    [ctx, store({ label: '' }), 'store-label-invalid'],
    [ctx, store({ storeId: 'ghost' }), 'store-unknown'],
    [stored, store({ label: 'Reads' }), 'store-label-taken'],
    [ctx, store({ readModels: [] }), 'store-empty'],
    [ctx, store({ readModels: [readModelKey('Ghost')] }), 'read-model-unknown'],
    [stored, store({}), 'read-model-placed'],
    [ctx, store({ kind: 'tape' }), 'store-kind-unknown'],
    [ctx, store({ shard: 'two words' }), 'shard-invalid'],
    [ctx, store({ replicas: -1 }), 'replicas-invalid'],
    [ctx, { type: 'RemoveStore', storeId: 'ghost' }, 'store-unknown'],
    [ctx, primary({ target: serviceKey('Ghost') }), 'store-unknown'],
    [ctx, primary({ relay: 'pigeon' }), 'relay-unknown'],
    [ctx, primary({ kind: 'tape' }), 'store-kind-unknown'],
    [ctx, primary({ shard: 'two words' }), 'shard-invalid'],
    [ctx, primary({ replicas: 1.5 }), 'replicas-invalid'],
    [ctx, { type: 'SetCache', readModel: readModelKey('Ghost'), engine: 'redis' }, 'read-model-unknown'],
    [ctx, { type: 'SetCache', readModel: rm, engine: 'varnish' }, 'cache-unknown'],
    [ctx, { type: 'SetCache', readModel: rm, engine: 'redis', ttl: 'soon' }, 'ttl-invalid'],
    [ctx, { type: 'SetCdn', readModel: readModelKey('Ghost'), on: true }, 'read-model-unknown'],
    [ctx, { type: 'SetCdn', readModel: rm, on: true, ttl: 'soon' }, 'ttl-invalid'],
    [ctx, { type: 'SetTenancy', model: 'some', field: 'orderId' }, 'tenancy-unknown'],
    [ctx, { type: 'SetTenancy', model: 'shared', field: 'two words' }, 'tenant-field-invalid'],
    [ctx, { type: 'SetDefaultLoad', scale: 'lots' }, 'load-invalid'],
    [ctx, { type: 'SetTarget', target: 'always' }, 'target-invalid'],
    [ctx, { type: 'SetZones', zones: 1 }, 'zones-invalid'],
    [ctx, { type: 'SetResponseTime', slo: 'fast' }, 'response-time-invalid'],
    [ctx, { type: 'SetOperation', kind: 'C', operation: 'ghost', scale: '' }, 'operation-unknown'],
    [ctx, { type: 'SetOperation', kind: 'C', operation: 'placeOrder', scale: 'lots' }, 'load-invalid'],
    [ctx, { type: 'SetOperation', kind: 'C', operation: 'placeOrder', scale: '', consistency: 'XX/YY' }, 'consistency-unknown'],
    [ctx, { type: 'SetFailure', kind: 'C', operation: 'ghost' }, 'operation-unknown'],
    [ctx, { type: 'SetFailure', kind: 'C', operation: 'placeOrder', onFailure: 'shrug' }, 'fallback-unknown'],
    [ctx, { type: 'SetFailure', kind: 'C', operation: 'placeOrder', timeout: 'soon' }, 'timeout-invalid'],
    [ctx, { type: 'SetFailure', kind: 'C', operation: 'placeOrder', limit: 'many' }, 'limit-invalid'],
    [ctx, { type: 'SetFailure', kind: 'C', operation: 'placeOrder', onFailure: 'degrades', degradesTo: ' ' }, 'degrades-empty'],
    [ctx, { type: 'SetDeadLetter', after: 0 }, 'attempts-invalid'],
    [ctx, { type: 'SetWorkflow', workflow: 'ghost', style: 'orchestrated' }, 'workflow-unknown'],
    [ctx, { type: 'SetWorkflow', workflow: 'placeOrder', style: 'improvised' }, 'workflow-style-unknown'],
    [ctx, { type: 'SetUndo', command: 'ghost', by: 'none' }, 'operation-unknown'],
    [ctx, { type: 'SetUndo', command: 'placeOrder', by: 'placeOrder' }, 'undo-itself'],
    [ctx, { type: 'EditArch', text: 42 }, 'arch-invalid'],
    [ctx, { type: 'Nothing' }, 'command-unknown'],
  ];
  for (const [state, command, expected] of rows) assert.equal(code(state, command), expected, JSON.stringify(command));
});

test('text that cannot be read is refused with its diagnostics', { todo: PHASE2 }, () => {
  const { ctx } = documents();
  const r = decide(ctx, { type: 'EditArch', text: `${ctx.arch}stile eda\n` });
  assert.equal(r.error.code, 'arch-invalid');
  assert.ok(r.error.details.diagnostics.some((d) => d.severity === 'error' && d.message.includes('"stile" is not an archline statement')));
});
