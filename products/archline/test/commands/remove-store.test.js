// RemoveStore: a read model store goes away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideRemoveStore, STORE_REMOVED } from '../../src/domain/commands/remove-store.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideRemoveStore(state, { type: 'RemoveStore', ...meta, ...fields }, meta);

const stored = api.setStore(ctx, { label: 'Reads', readModels: [readModelKey('OrderStatus', ctx)], kind: null, shard: null, replicas: 0 });

test('the event is named architecture-store-removed', () => {
  assert.equal(STORE_REMOVED, 'architecture-store-removed');
});

test('Given a store Reads When it is removed Then one store-removed event', () => {
  same(run(stored, { storeId: 'reads' }), accepted({ name: STORE_REMOVED, storeId: 'reads' }));
});

test('Given no store Reads When it is removed Then store-unknown', () => {
  same(run(ctx, { storeId: 'reads' }), refused('store-unknown', 'no store reads', { storeId: 'reads' }));
});
