// ChangeTopology: the topology axis of the style.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideChangeTopology, TOPOLOGY_CHANGED } from '../../src/domain/commands/change-topology.js';
import { initialState } from '../../src/domain/decider.js';
import { meta, refused, accepted, none, same } from '../support/decisions.js';

const change = (topology) => decideChangeTopology(initialState(), { type: 'ChangeTopology', topology, ...meta }, meta);

test('the event is named architecture-topology-changed', () => {
  assert.equal(TOPOLOGY_CHANGED, 'architecture-topology-changed');
});

test('Given monolith When the topology is changed to monolith Then no events', () => {
  same(change('monolith'), none);
});

test('Given monolith When the topology is changed to microservices Then one topology-changed event', () => {
  same(change('microservices'), accepted({ name: TOPOLOGY_CHANGED, topology: 'microservices' }));
});

test('Given any document When an unknown topology is requested Then topology-unknown and no events', () => {
  same(change('swarm'), refused('topology-unknown', 'unknown topology: swarm', { topology: 'swarm' }));
});
