// SetOperation: the load and consistency of a command (kind C) or a read model (kind Q).
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetOperation, OPERATION_SET } from '../../src/domain/commands/set-operation.js';
import { SCALE_HINT } from '../../src/domain/load.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetOperation(state, { type: 'SetOperation', ...meta, ...fields }, meta);

test('the event is named architecture-operation-set', () => {
  assert.equal(OPERATION_SET, 'architecture-operation-set');
});

test('Given placeOrder When it gets 100 rps Then one operation-set event', () => {
  same(run(ctx, { kind: 'C', operation: 'placeOrder', scale: '100 rps', consistency: null }), accepted({ name: OPERATION_SET, kind: 'C', operation: 'placeOrder', scale: '100 rps', consistency: null }));
});

test('Given OrderStatus When it reads strictly with no load Then one operation-set event', () => {
  same(run(ctx, { kind: 'Q', operation: 'OrderStatus', scale: '', consistency: 'PC/EC' }), accepted({ name: OPERATION_SET, kind: 'Q', operation: 'OrderStatus', scale: null, consistency: 'PC/EC' }));
});

test('Given the contexts model When the operation or its kind is unknown Then operation-unknown', () => {
  same(run(ctx, { kind: 'C', operation: 'nope', scale: '' }), refused('operation-unknown', 'the imported model has no operation nope', { operation: 'nope' }));
  same(run(ctx, { kind: 'X', operation: 'placeOrder', scale: '' }), refused('operation-unknown', 'the imported model has no operation placeOrder', { operation: 'placeOrder' }));
});

test('Given placeOrder When the load cannot be read Then load-invalid', () => {
  same(run(ctx, { kind: 'C', operation: 'placeOrder', scale: 'lots' }), refused('load-invalid', SCALE_HINT, { scale: 'lots' }));
});

test('Given placeOrder When the consistency is unknown Then consistency-unknown', () => {
  same(run(ctx, { kind: 'C', operation: 'placeOrder', scale: '', consistency: 'XX' }), refused('consistency-unknown', 'unknown consistency: XX', { consistency: 'XX' }));
});
