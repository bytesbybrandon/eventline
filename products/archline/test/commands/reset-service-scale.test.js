// ResetServiceScale: a service goes back to following traffic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideResetServiceScale, SERVICE_SCALE_RESET } from '../../src/domain/commands/reset-service-scale.js';
import { api } from '../support/archline.js';
import { meta, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const reset = (state, service) => decideResetServiceScale(state, { type: 'ResetServiceScale', service, ...meta }, meta);

test('the event is named architecture-service-scale-reset', () => {
  assert.equal(SERVICE_SCALE_RESET, 'architecture-service-scale-reset');
});

test('Given Orders fixed at 4 When its scale is reset Then one service-scale-reset event', () => {
  same(reset(api.scale(ctx, key('orders'), 4), key('orders')), accepted({ name: SERVICE_SCALE_RESET, service: key('orders') }));
});

test('Given a service without a fixed count When its scale is reset Then no events', () => {
  same(reset(ctx, key('orders')), none);
});
