// UngroupServices: a grouping is removed and its services are drawn on their own again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideUngroupServices, SERVICES_UNGROUPED } from '../../src/domain/commands/ungroup-services.js';
import { api } from '../support/archline.js';
import { meta, refused, accepted, same, contexts } from '../support/decisions.js';

const ctx = contexts();
const ungroup = (state, groupId) => decideUngroupServices(state, { type: 'UngroupServices', groupId, ...meta }, meta);

test('the event is named architecture-services-ungrouped', () => {
  assert.equal(SERVICES_UNGROUPED, 'architecture-services-ungrouped');
});

test('Given a grouping commerce When it is ungrouped Then one services-ungrouped event', () => {
  same(ungroup(api.group(ctx, 'Commerce', ['Orders', 'Payments'], 'store'), 'commerce'), accepted({ name: SERVICES_UNGROUPED, groupId: 'commerce' }));
});

test('Given no grouping nope When it is ungrouped Then grouping-unknown', () => {
  same(ungroup(ctx, 'nope'), refused('grouping-unknown', 'no grouping nope', { groupId: 'nope' }));
});
