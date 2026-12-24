// SetCache: the cache in front of a read model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetCache, CACHE_SET } from '../../src/domain/commands/set-cache.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetCache(state, { type: 'SetCache', ...meta, ...fields }, meta);

const rm = readModelKey('OrderStatus', ctx);
const TTL = 'write the time to live like 60s, 5m, 24h or 7d';

test('the event is named architecture-cache-set', () => {
  assert.equal(CACHE_SET, 'architecture-cache-set');
});

test('Given OrderStatus When it gets a redis cache for 5m Then one cache-set event', () => {
  same(run(ctx, { readModel: rm, engine: 'redis', ttl: '5m' }), accepted({ name: CACHE_SET, readModel: rm, label: 'OrderStatus', cache: { engine: 'redis', ttl: '5m' } }));
});

test('Given OrderStatus When the cache is turned off or follows the model Then the event says none or null, with no time to live', () => {
  same(run(ctx, { readModel: rm, engine: 'none', ttl: '5m' }), accepted({ name: CACHE_SET, readModel: rm, label: 'OrderStatus', cache: { engine: 'none', ttl: null } }));
  same(run(ctx, { readModel: rm, engine: null }), accepted({ name: CACHE_SET, readModel: rm, label: 'OrderStatus', cache: null }));
});

test('Given the contexts model When the read model is unknown Then read-model-unknown', () => {
  same(run(ctx, { readModel: 'el:read-model:nope', engine: 'redis' }), refused('read-model-unknown', 'the imported model has no read model el:read-model:nope', { readModel: 'el:read-model:nope' }));
});

test('Given OrderStatus When the engine is unknown Then cache-unknown', () => {
  same(run(ctx, { readModel: rm, engine: 'disk' }), refused('cache-unknown', 'unknown cache: disk', { engine: 'disk' }));
});

test('Given OrderStatus When the time to live is not a duration Then ttl-invalid', () => {
  same(run(ctx, { readModel: rm, engine: 'redis', ttl: '5 minutes' }), refused('ttl-invalid', TTL, { ttl: '5 minutes' }));
});
