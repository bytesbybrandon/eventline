// SetCdn: a read model behind the CDN, or not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetCdn, CDN_SET } from '../../src/domain/commands/set-cdn.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetCdn(state, { type: 'SetCdn', ...meta, ...fields }, meta);

const rm = readModelKey('OrderStatus', ctx);

test('the event is named architecture-cdn-set', () => {
  assert.equal(CDN_SET, 'architecture-cdn-set');
});

test('Given OrderStatus When it goes behind the CDN for 60s Then one cdn-set event, the hit share left as the text has it', () => {
  same(run(ctx, { readModel: rm, on: true, ttl: '60s' }), accepted({ name: CDN_SET, readModel: rm, label: 'OrderStatus', cdn: { ttl: '60s', hit: null } }));
});

test('Given OrderStatus When it leaves the CDN Then the event has no CDN', () => {
  same(run(ctx, { readModel: rm, on: false }), accepted({ name: CDN_SET, readModel: rm, label: 'OrderStatus', cdn: null }));
});

test('Given the contexts model When the read model is unknown Then read-model-unknown', () => {
  same(run(ctx, { readModel: 'el:read-model:nope', on: true }), refused('read-model-unknown', 'the imported model has no read model el:read-model:nope', { readModel: 'el:read-model:nope' }));
});

test('Given OrderStatus When the time to live is not a duration Then ttl-invalid', () => {
  same(run(ctx, { readModel: rm, on: true, ttl: 'soon' }), refused('ttl-invalid', 'write the time to live like 60s, 5m, 24h or 7d', { ttl: 'soon' }));
});
