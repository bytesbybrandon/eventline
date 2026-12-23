// ScaleService: a service, or a unit of services deployed together, gets a fixed instance count.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideScaleService, SERVICE_SCALED } from '../../src/domain/commands/scale-service.js';
import { api } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const scale = (state, service, instances) => decideScaleService(state, { type: 'ScaleService', service, instances, ...meta }, meta);

test('the event is named architecture-service-scaled', () => {
  assert.equal(SERVICE_SCALED, 'architecture-service-scaled');
});

test('Given Orders When it is fixed at 3 instances Then one service-scaled event', () => {
  same(scale(ctx, key('orders'), 3), accepted({ name: SERVICE_SCALED, service: key('orders'), instances: 3 }));
});

test('Given a unit deployed together When the unit is fixed at 2 instances Then one service-scaled event for the unit', () => {
  const unit = api.group(ctx, 'Fulfilment', ['Payments', 'Shipping'], 'deployment');
  same(scale(unit, 'og:fulfilment', 2), accepted({ name: SERVICE_SCALED, service: 'og:fulfilment', instances: 2 }));
});

test('Given a store grouping When it is scaled as a unit Then service-unknown, since only deployment units scale together', () => {
  const store = api.group(ctx, 'Commerce', ['Orders', 'Payments'], 'store');
  same(scale(store, 'og:commerce', 2), refused('service-unknown', 'the imported model has no service og:commerce', { service: 'og:commerce' }));
});

test('Given three services When an unknown service is scaled Then service-unknown', () => {
  same(scale(ctx, key('nowhere'), 2), refused('service-unknown', `the imported model has no service ${key('nowhere')}`, { service: key('nowhere') }));
});

test('Given Orders When the count is not a whole number from 1 to 1000 Then instances-invalid', () => {
  for (const n of [0, 1001, 1.5, '3']) same(scale(ctx, key('orders'), n), refused('instances-invalid', 'instances must be a whole number from 1 to 1000', { instances: n }));
});

test('Given Orders fixed at 3 When it is fixed at 3 again Then no events', () => {
  same(scale(api.scale(ctx, key('orders'), 3), key('orders'), 3), none);
});
