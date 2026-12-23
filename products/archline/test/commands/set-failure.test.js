// SetFailure: what an operation does when it fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetFailure, FAILURE_SET } from '../../src/domain/commands/set-failure.js';
import { TIMEOUT_HINT, LIMIT_HINT } from '../../src/domain/load.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetFailure(state, { type: 'SetFailure', ...meta, ...fields }, meta);

const failure = (over) => run(ctx, { kind: 'C', operation: 'placeOrder', ...over });

test('the event is named architecture-failure-set', () => {
  assert.equal(FAILURE_SET, 'architecture-failure-set');
});

test('Given placeOrder When it gets a timeout, a limit and degrades Then one failure-set event with the options in order', () => {
  same(failure({ onFailure: 'degrades', degradesTo: ' the "last"  list ', timeout: '2s', limit: '100 rps' }), accepted({ name: FAILURE_SET, kind: 'C', operation: 'placeOrder', options: [
    { name: 'timeout', args: '2s' }, { name: 'degrades', args: '"the \\"last\\" list"' }, { name: 'limit', args: '100 rps' },
  ] }));
});

test('Given placeOrder When it fails closed with nothing else Then one option with no arguments', () => {
  same(failure({ onFailure: 'fail-closed' }), accepted({ name: FAILURE_SET, kind: 'C', operation: 'placeOrder', options: [{ name: 'fail-closed', args: null }] }));
});

test('Given the contexts model When the operation is unknown Then operation-unknown', () => {
  same(failure({ operation: 'nope' }), refused('operation-unknown', 'the imported model has no operation nope', { operation: 'nope' }));
});

test('Given placeOrder When the way to fail is unknown Then fallback-unknown', () => {
  same(failure({ onFailure: 'retry' }), refused('fallback-unknown', 'unknown way to fail: retry', { onFailure: 'retry' }));
});

test('Given placeOrder When the timeout or limit cannot be read Then timeout-invalid or limit-invalid', () => {
  same(failure({ timeout: 'soon' }), refused('timeout-invalid', TIMEOUT_HINT, { timeout: 'soon' }));
  same(failure({ limit: 'many' }), refused('limit-invalid', LIMIT_HINT, { limit: 'many' }));
});

test('Given placeOrder When it degrades to nothing Then degrades-empty', () => {
  same(failure({ onFailure: 'degrades', degradesTo: ' ' }), refused('degrades-empty', 'say what users get instead, such as the last known list'));
});
