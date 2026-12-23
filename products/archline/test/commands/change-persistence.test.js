// ChangePersistence: the persistence axis of the style.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideChangePersistence, PERSISTENCE_CHANGED } from '../../src/domain/commands/change-persistence.js';
import { initialState } from '../../src/domain/decider.js';
import { meta, refused, accepted, none, same } from '../support/decisions.js';

const change = (persistence) => decideChangePersistence(initialState(), { type: 'ChangePersistence', persistence, ...meta }, meta);

test('the event is named architecture-persistence-changed', () => {
  assert.equal(PERSISTENCE_CHANGED, 'architecture-persistence-changed');
});

test('Given event-sourced When the persistence is changed to event-sourced Then no events', () => {
  same(change('event-sourced'), none);
});

test('Given event-sourced When the persistence is changed to state Then one persistence-changed event', () => {
  same(change('state'), accepted({ name: PERSISTENCE_CHANGED, persistence: 'state' }));
});

test('Given any document When an unknown persistence is requested Then persistence-unknown and no events', () => {
  same(change('files'), refused('persistence-unknown', 'unknown persistence: files', { persistence: 'files' }));
});
