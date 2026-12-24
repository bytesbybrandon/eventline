// Spec 009 B9 (FR-019): an element with an eventline @id is keyed by it, so a rename keeps its node and position.
import test from 'node:test';
import assert from 'node:assert/strict';
import { api, view, dsl } from './support/archline.js';

const withId = dsl('twitter-pure.dsl').replace('@arch.cache(bergcache, ttl=24h)', '@arch.cache(bergcache, ttl=24h) @id(user-profile)');

test('B9: a renamed read model with an @id keeps its node id, position and #id lines', () => {
  const doc = api.importInto(api.baseline(), withId, 't');
  const rm = view(doc).nodes.find((n) => n.label === 'UserProfile');
  assert.equal(rm.id, 'el:read-model:#user-profile');
  const renamed = api.update(api.move(doc, rm.id, { x: 10, y: 20 }), withId.replace('readmodel UserProfile(userId)', 'readmodel AccountProfile(userId)'), 't');
  assert.equal(view(renamed).nodes.find((n) => n.label === 'AccountProfile').id, rm.id);
  assert.deepEqual(renamed.positions[rm.id], { x: 10, y: 20 });
  assert.equal(api.lines(renamed, 'cache #user-profile redis').caches[rm.id].engine, 'redis');
});

test('B9: without an @id the key is the name', () => {
  assert(view(api.importInto(api.baseline(), dsl('twitter-pure.dsl'), 't')).nodes.some((n) => n.id === 'el:read-model:userprofile'));
});
