// SetPrimary: the settings of the store services write to, and its outbox relay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetPrimary, PRIMARY_SET } from '../../src/domain/commands/set-primary.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetPrimary(state, { type: 'SetPrimary', ...meta, ...fields }, meta);

const primary = (state, over = {}) => run(state, { target: key('orders'), replicas: 0, ...over });

test('the event is named architecture-primary-set', () => {
  assert.equal(PRIMARY_SET, 'architecture-primary-set');
});

test('Given Orders When its store gets replicas and a polling relay Then one primary-set event naming the service', () => {
  same(primary(ctx, { replicas: 2, relay: 'polling' }), accepted({ name: PRIMARY_SET, target: key('orders'), label: 'Orders', kind: null, shard: null, replicas: 2, relay: 'polling' }));
});

test('Given a monolith When its one store is set Then one primary-set event with no name', () => {
  same(primary(api.baseline(), { target: '', kind: 'relational', shard: 'tenantId' }), accepted({ name: PRIMARY_SET, target: '', label: null, kind: 'relational', shard: 'tenantId', replicas: 0, relay: null }));
});

test('Given any document When the store is unknown Then store-unknown', () => {
  same(primary(ctx, { target: 'x' }), refused('store-unknown', 'no store for x', { target: 'x' }));
});

test('Given Orders When the relay is unknown Then relay-unknown, after the settings', () => {
  same(primary(ctx, { relay: 'smoke' }), refused('relay-unknown', 'unknown outbox relay: smoke', { relay: 'smoke' }));
  same(primary(ctx, { relay: 'smoke', replicas: 1.5 }), refused('replicas-invalid', 'replicas must be a whole number from 0 to 10', { replicas: 1.5 }));
});
