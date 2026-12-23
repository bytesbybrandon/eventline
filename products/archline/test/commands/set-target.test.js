// SetTarget: the availability target of the whole system.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetTarget, TARGET_SET } from '../../src/domain/commands/set-target.js';
import { TARGET_HINT } from '../../src/domain/availability.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetTarget(state, { type: 'SetTarget', ...meta, ...fields }, meta);

test('the event is named architecture-target-set', () => {
  assert.equal(TARGET_SET, 'architecture-target-set');
});

test('Given no target When it is 99.99% Then one target-set event with the number', () => {
  same(run(ctx, { target: '99.99%' }), accepted({ name: TARGET_SET, target: 99.99 }));
});

test('Given a target of 99.99% When it is set again, or none is set on none Then no events', () => {
  same(run(api.setTarget(ctx, '99.99%'), { target: '99.99%' }), none);
  same(run(ctx, { target: '' }), none);
});

test('Given any document When the target cannot be read Then target-invalid', () => {
  same(run(ctx, { target: 'high' }), refused('target-invalid', TARGET_HINT, { target: 'high' }));
});
