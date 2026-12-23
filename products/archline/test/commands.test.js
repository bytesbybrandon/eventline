// Spec 001 Appendix A: every command's refusals, each with no event recorded, and no-op commands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/domain/decider.js';
import { importEventlineDsl } from '../src/adapters/eventline.js';
import { api, draftOf } from './support/new-api.js';
import { dsl, parse } from './support/scenarios.js';

const meta = { id: 'e1', at: 't' };
const refused = (state, command, code) => {
  const r = decide(state, { ...meta, ...command });
  assert.equal(r.ok, false, `${command.type} should refuse with ${code}`);
  assert.equal(r.error.kind, 'BusinessError');
  assert.equal(r.error.code, code);
  assert.equal(typeof r.error.message, 'string');
};
const none = (state, command) => assert.deepEqual(decide(state, { ...meta, ...command }), { ok: true, value: [] }, command.type);

const empty = api.baseline();
const ctx = api.importInto(api.setTopology(api.baseline(), 'microservices'), dsl('contexts.dsl'), 'contexts');
const key = (n) => `el:microservice:${n}`;
const grouped = api.group(ctx, 'Commerce', ['Orders', 'Payments'], 'store');

test('RecordRequirement: requirement-unknown, requirement-params-invalid', () => {
  refused(empty, { type: 'RecordRequirement', name: 'nope', params: {} }, 'requirement-unknown');
  refused(empty, { type: 'RecordRequirement', name: 'architecture-users-grown', params: { to_rps: -1 } }, 'requirement-params-invalid');
});

test('ImportDraft: bad eventline text is refused by the import adapter with eventline-dsl-invalid', () => {
  assert.equal(importEventlineDsl('this is not eventline (', { parse, name: 'bad' }).error.code, 'eventline-dsl-invalid');
});

test('UpdateModel: model-missing; an identical update records nothing', () => {
  const d = draftOf(dsl('contexts.dsl'), 'contexts');
  refused(empty, { type: 'UpdateModel', ...d }, 'model-missing');
  none(ctx, { type: 'UpdateModel', ...d });
  assert.equal(decide(ctx, { ...meta, type: 'UpdateModel', ...draftOf(dsl('contexts-shrunk.dsl'), 'contexts') }).value.length, 1);
});

test('ChangeStyle, ChangePersistence, ChangeTopology: unknown values refused; the current value records nothing', () => {
  refused(empty, { type: 'ChangeStyle', mode: 'mesh' }, 'mode-unknown');
  refused(empty, { type: 'ChangePersistence', persistence: 'files' }, 'persistence-unknown');
  refused(empty, { type: 'ChangeTopology', topology: 'swarm' }, 'topology-unknown');
  none(empty, { type: 'ChangeStyle', mode: empty.mode });
  none(empty, { type: 'ChangePersistence', persistence: empty.persistence });
  none(empty, { type: 'ChangeTopology', topology: empty.topology });
});

test('GroupServices: every refusal', () => {
  const g = (over) => ({ type: 'GroupServices', label: 'Team', services: [key('orders'), key('shipping')], share: 'store', ...over });
  refused(ctx, g({ share: 'cluster' }), 'share-unknown');
  refused(ctx, g({ label: '' }), 'grouping-label-invalid');
  refused(ctx, g({ label: '!!!' }), 'grouping-label-invalid');
  refused(ctx, g({ label: 'x'.repeat(41) }), 'grouping-label-invalid');
  refused(grouped, g({ label: 'Commerce', services: [key('shipping'), key('orders')] }), 'grouping-label-taken');
  refused(ctx, g({ services: [key('orders')] }), 'grouping-too-small');
  refused(ctx, g({ services: [key('orders'), key('nowhere')] }), 'service-unknown');
  refused(grouped, g({ services: [key('orders'), key('shipping')] }), 'service-already-grouped');
});

test('UngroupServices: grouping-unknown', () => {
  refused(ctx, { type: 'UngroupServices', groupId: 'nope' }, 'grouping-unknown');
});

test('ScaleService: service-unknown, instances-invalid; the current count records nothing', () => {
  refused(ctx, { type: 'ScaleService', service: key('nowhere'), instances: 2 }, 'service-unknown');
  for (const n of [0, 21, 1.5, '3']) refused(ctx, { type: 'ScaleService', service: key('orders'), instances: n }, 'instances-invalid');
  none(api.scale(ctx, key('orders'), 3), { type: 'ScaleService', service: key('orders'), instances: 3 });
});

test('ResetServiceScale: a service without a fixed count records nothing', () => {
  none(ctx, { type: 'ResetServiceScale', service: key('orders') });
});

test('EditArch: arch-invalid names the line; the same text records nothing', () => {
  refused(ctx, { type: 'EditArch', text: 42 }, 'arch-invalid');
  const r = decide(ctx, { ...meta, type: 'EditArch', text: `${ctx.arch}style mesh\n` });
  assert.equal(r.error.code, 'arch-invalid');
  assert.match(r.error.message, /^line \d+:/);
  none(ctx, { type: 'EditArch', text: ctx.arch });
});

test('any other command: command-unknown', () => {
  refused(empty, { type: 'Explode' }, 'command-unknown');
});

test('a real model update keeps requirements, positions, the .arch text and fixed counts', () => {
  const before = api.move(api.apply(api.scale(ctx, key('orders'), 4), 'users', { from_rps: 20, to_rps: 800 }), key('orders'), { x: 40, y: 60 });
  const after = api.update(before, dsl('contexts-shrunk.dsl'), 'contexts');
  assert.deepEqual(after.requirements, before.requirements);
  assert.deepEqual(after.positions, before.positions);
  assert.equal(after.arch, before.arch);
  assert.equal(after.scaling[key('orders')], 4);
  assert.notDeepEqual(after.draft, before.draft);
});
