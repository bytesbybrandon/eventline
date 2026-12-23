// SetRuntime: what a service, unit or worker runs on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetRuntime, RUNTIME_SET } from '../../src/domain/commands/set-runtime.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetRuntime(state, { type: 'SetRuntime', ...meta, ...fields }, meta);

test('the event is named architecture-runtime-set', () => {
  assert.equal(RUNTIME_SET, 'architecture-runtime-set');
});

test('Given Orders on containers When it is put on functions Then one runtime-set event naming it', () => {
  same(run(ctx, { target: 'orders', on: 'functions' }), accepted({ name: RUNTIME_SET, target: 'orders', label: 'Orders', on: 'functions' }));
});

test('Given Orders on functions When it goes back to containers, what the topology implies Then the event clears the line', () => {
  const fns = api.setRuntime(ctx, { target: 'orders', on: 'functions' });
  same(run(fns, { target: 'orders', on: 'containers' }), accepted({ name: RUNTIME_SET, target: 'orders', label: 'Orders', on: null }));
});

test('Given a worker When it is put on functions Then one runtime-set event naming the worker', () => {
  same(run(ctx, { target: 'charger', on: 'functions' }), accepted({ name: RUNTIME_SET, target: 'charger', label: 'charger', on: 'functions' }));
});

test('Given Orders on containers When it is put on containers Then no events', () => {
  same(run(ctx, { target: 'orders', on: 'containers' }), none);
});

test('Given any document When the target is unknown Then run-target-unknown', () => {
  same(run(ctx, { target: 'nowhere', on: 'functions' }), refused('run-target-unknown', 'there is no service, unit or worker nowhere', { target: 'nowhere' }));
});

test('Given Orders When the runtime is unknown Then runtime-unknown', () => {
  same(run(ctx, { target: 'orders', on: 'vms' }), refused('runtime-unknown', 'unknown runtime: vms', { on: 'vms' }));
});
