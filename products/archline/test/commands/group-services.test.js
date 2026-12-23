// GroupServices: services that share one store, or are deployed together as one unit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideGroupServices, SERVICES_GROUPED } from '../../src/domain/commands/group-services.js';
import { api } from '../support/archline.js';
import { meta, refused, accepted, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const grouped = api.group(ctx, 'Commerce', ['Orders', 'Payments'], 'store');
const group = (state, over) => decideGroupServices(state, { type: 'GroupServices', label: 'Team', services: [key('orders'), key('shipping')], share: 'store', ...meta, ...over }, meta);
const LABEL = 'a grouping needs a name of 1 to 40 characters, with at least one letter or digit';

test('the event is named architecture-services-grouped', () => {
  assert.equal(SERVICES_GROUPED, 'architecture-services-grouped');
});

test('Given three services When two are grouped under a padded name Then one services-grouped event with the trimmed name and its id', () => {
  same(group(ctx, { label: '  Team  ', share: 'deployment' }), accepted({ name: SERVICES_GROUPED, groupId: 'team', label: 'Team', services: [key('orders'), key('shipping')], share: 'deployment' }));
});

test('Given any document When the share is unknown Then share-unknown, checked first', () => {
  same(group(ctx, { share: 'cluster', label: '' }), refused('share-unknown', 'unknown share: cluster', { share: 'cluster' }));
});

test('Given any document When the name is empty, has no letter or digit, is too long or is not text Then grouping-label-invalid', () => {
  for (const label of ['', '!!!', 'x'.repeat(41), 42]) same(group(ctx, { label }), refused('grouping-label-invalid', LABEL, { label }));
});

test('Given a grouping named Commerce When another is named Commerce Then grouping-label-taken', () => {
  same(group(grouped, { label: 'Commerce', services: [key('shipping'), key('orders')] }), refused('grouping-label-taken', 'a grouping named Commerce already exists', { label: 'Commerce' }));
});

test('Given any document When fewer than two distinct services are named Then grouping-too-small', () => {
  same(group(ctx, { services: [key('orders')] }), refused('grouping-too-small', 'a grouping needs at least two services', { services: [key('orders')] }));
  same(group(ctx, { services: [key('orders'), key('orders')] }), refused('grouping-too-small', 'a grouping needs at least two services', { services: [key('orders')] }));
  same(group(ctx, { services: 'orders' }), refused('grouping-too-small', 'a grouping needs at least two services', { services: [] }));
});

test('Given three services When an unknown service is named Then service-unknown', () => {
  same(group(ctx, { services: [key('orders'), key('nowhere')] }), refused('service-unknown', `the imported model has no service ${key('nowhere')}`, { service: key('nowhere') }));
});

test('Given Orders in a grouping When it is grouped again Then service-already-grouped', () => {
  same(group(grouped, { services: [key('orders'), key('shipping')] }), refused('service-already-grouped', `service ${key('orders')} is already in a grouping; ungroup it first`, { service: key('orders') }));
});
