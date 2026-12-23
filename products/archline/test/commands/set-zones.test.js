// SetZones: the number of zones the system runs in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetZones, ZONES_SET } from '../../src/domain/commands/set-zones.js';
import { ZONES_HINT } from '../../src/domain/availability.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetZones(state, { type: 'SetZones', ...meta, ...fields }, meta);

test('the event is named architecture-zones-set', () => {
  assert.equal(ZONES_SET, 'architecture-zones-set');
});

test('Given no zones When there are 3 Then one zones-set event', () => {
  same(run(ctx, { zones: 3 }), accepted({ name: ZONES_SET, zones: 3 }));
});

test('Given 3 zones When 3 are set again, or none on none Then no events', () => {
  same(run(api.setZones(ctx, 3), { zones: 3 }), none);
  same(run(ctx, { zones: null }), none);
});

test('Given any document When the count is not 2 to 10 Then zones-invalid', () => {
  for (const zones of [1, 11, 'x']) same(run(ctx, { zones }), refused('zones-invalid', ZONES_HINT, { zones }));
});
