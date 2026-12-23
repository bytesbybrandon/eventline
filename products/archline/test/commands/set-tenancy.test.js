// SetTenancy: how tenants share the system.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetTenancy, TENANCY_SET } from '../../src/domain/commands/set-tenancy.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetTenancy(state, { type: 'SetTenancy', ...meta, ...fields }, meta);

test('the event is named architecture-tenancy-set', () => {
  assert.equal(TENANCY_SET, 'architecture-tenancy-set');
});

test('Given any document When tenancy is hybrid with dedicated tenants Then one tenancy-set event with the names tidied and once each', () => {
  same(run(ctx, { model: 'hybrid', field: ' tenantId ', dedicated: ['Acme  Co', 'Acme Co', ' '] }), accepted({ name: TENANCY_SET, tenancy: { model: 'hybrid', field: 'tenantId', dedicated: ['Acme Co'] } }));
});

test('Given any document When tenancy is shared Then dedicated tenants are dropped', () => {
  same(run(ctx, { model: 'shared', field: 'tenantId', dedicated: ['Acme'] }), accepted({ name: TENANCY_SET, tenancy: { model: 'shared', field: 'tenantId', dedicated: [] } }));
});

test('Given any document When the model is null Then one tenancy-set event back to one tenant', () => {
  same(run(ctx, { model: null }), accepted({ name: TENANCY_SET, tenancy: null }));
});

test('Given any document When the model is unknown Then tenancy-unknown', () => {
  same(run(ctx, { model: 'solo', field: 'tenantId' }), refused('tenancy-unknown', 'unknown tenancy: solo', { model: 'solo' }));
});

test('Given any document When the tenant key is not one field Then tenant-field-invalid', () => {
  same(run(ctx, { model: 'per-tenant', field: '1x' }), refused('tenant-field-invalid', 'the tenant key is the name of one field, such as tenantId', { field: '1x' }));
});
