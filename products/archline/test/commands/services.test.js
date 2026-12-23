// The imported model's services, shared by the GroupServices, ScaleService and EditArch slices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { servicesOf } from '../../src/domain/commands/services.js';

test('Given no imported model, a model without services, or one with services When its services are read Then none, none, and the services', () => {
  assert.deepEqual(servicesOf({ draft: null }), []);
  assert.deepEqual(servicesOf({ draft: {} }), []);
  const services = [{ key: 'el:microservice:orders', label: 'Orders' }];
  assert.equal(servicesOf({ draft: { services } }), services);
});
