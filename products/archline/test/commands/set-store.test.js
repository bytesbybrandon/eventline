// SetStore: a store for read models, new or changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetStore, STORE_SET } from '../../src/domain/commands/set-store.js';
import { MAX_REPLICAS } from '../../src/domain/data.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetStore(state, { type: 'SetStore', ...meta, ...fields }, meta);

const stored = api.setStore(ctx, { label: 'Reads', readModels: [readModelKey('OrderStatus', ctx)], kind: 'document', shard: null, replicas: 0 });
const store = (state, over = {}) => run(state, { label: 'Reads', readModels: [readModelKey('OrderStatus', ctx)], kind: 'document', shard: null, replicas: 0, ...over });
const LABEL = 'a store needs a name of 1 to 40 characters, with at least one letter or digit';

test('the event is named architecture-store-set', () => {
  assert.equal(STORE_SET, 'architecture-store-set');
});

test('Given a read model When it is placed on a new store Then one store-set event with the store id, names and settings', () => {
  same(store(ctx, { label: '  Reads ' }), accepted({ name: STORE_SET, storeId: 'reads', label: 'Reads', names: ['OrderStatus'], kind: 'document', shard: null, replicas: 0 }));
});

test('Given a store When it is changed under its id Then one store-set event for that store', () => {
  same(store(stored, { storeId: 'reads', label: 'Reads', kind: 'key-value', replicas: 2 }), accepted({ name: STORE_SET, storeId: 'reads', label: 'Reads', names: ['OrderStatus'], kind: 'key-value', shard: null, replicas: 2 }));
});

test('Given any document When the name is empty or has no letter or digit Then store-label-invalid', () => {
  for (const label of ['', '!!!', 42]) same(store(ctx, { label }), refused('store-label-invalid', LABEL, { label }));
});

test('Given no store reads When a store id is named Then store-unknown', () => {
  same(store(ctx, { storeId: 'reads' }), refused('store-unknown', 'no store reads', { storeId: 'reads' }));
});

test('Given a store named Reads When another is named Reads Then store-label-taken', () => {
  same(store(stored), refused('store-label-taken', 'a store named Reads already exists', { label: 'Reads' }));
});

test('Given any document When no read model is named Then store-empty', () => {
  same(store(ctx, { readModels: [] }), refused('store-empty', 'a store needs at least one read model'));
});

test('Given the contexts model When an unknown read model is named Then read-model-unknown', () => {
  same(store(ctx, { readModels: ['el:read-model:nope'] }), refused('read-model-unknown', 'the imported model has no read model el:read-model:nope', { readModel: 'el:read-model:nope' }));
});

test('Given OrderStatus on Reads When another store takes it Then read-model-placed', () => {
  same(store(stored, { label: 'More' }), refused('read-model-placed', 'OrderStatus is already in another store', { readModel: readModelKey('OrderStatus', ctx) }));
});

test('Given a store When its kind, shard key or replicas are not valid Then the settings codes', () => {
  same(store(ctx, { kind: 'tape' }), refused('store-kind-unknown', 'unknown store kind: tape', { kind: 'tape' }));
  same(store(ctx, { shard: '1x' }), refused('shard-invalid', 'a shard key is the name of one field', { shard: '1x' }));
  for (const replicas of [-1, MAX_REPLICAS + 1, 1.5]) same(store(ctx, { replicas }), refused('replicas-invalid', `replicas must be a whole number from 0 to ${MAX_REPLICAS}`, { replicas }));
});
