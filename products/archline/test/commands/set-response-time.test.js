// SetResponseTime: the response time of operations without one of their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetResponseTime, RESPONSE_TIME_SET } from '../../src/domain/commands/set-response-time.js';
import { RESPONSE_TIME_HINT } from '../../src/domain/load.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetResponseTime(state, { type: 'SetResponseTime', ...meta, ...fields }, meta);

// B7 (spec 009 FR-015): one concept per segment, where Dyad wrote architecture-response-time-set.
test('the event is named architecture-responsetime-set', () => {
  assert.equal(RESPONSE_TIME_SET, 'architecture-responsetime-set');
});

test('Given no response time When it is 200ms Then one response-time-set event with the bound', () => {
  same(run(ctx, { slo: '200ms' }), accepted({ name: RESPONSE_TIME_SET, slo: '<200ms' }));
});

test('Given <200ms When it is set again, or none on none Then no events', () => {
  same(run(api.setResponseTime(ctx, '<200ms'), { slo: '<200ms' }), none);
  same(run(ctx, { slo: '' }), none);
});

test('Given any document When the response time cannot be read Then response-time-invalid', () => {
  same(run(ctx, { slo: 'soon' }), refused('response-time-invalid', RESPONSE_TIME_HINT, { slo: 'soon' }));
});
