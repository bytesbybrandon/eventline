// SetDefaultLoad: the load of operations without one of their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetDefaultLoad, DEFAULT_LOAD_SET } from '../../src/domain/commands/set-default-load.js';
import { SCALE_HINT } from '../../src/domain/load.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetDefaultLoad(state, { type: 'SetDefaultLoad', ...meta, ...fields }, meta);

test('the event is named architecture-default-load-set', () => {
  assert.equal(DEFAULT_LOAD_SET, 'architecture-default-load-set');
});

test('Given any document When the default load is 800 rps Then one default-load-set event with the load as written', () => {
  same(run(ctx, { scale: ' 800 rps ' }), accepted({ name: DEFAULT_LOAD_SET, scale: '800 rps' }));
});

test('Given any document When the default load is empty Then the event clears it', () => {
  same(run(ctx, { scale: '' }), accepted({ name: DEFAULT_LOAD_SET, scale: null }));
});

test('Given any document When the load cannot be read Then load-invalid', () => {
  same(run(ctx, { scale: 'lots' }), refused('load-invalid', SCALE_HINT, { scale: 'lots' }));
});
