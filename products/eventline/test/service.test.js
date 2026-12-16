'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('../lib/parser');

test('parses service declarations and classifies command issuer', () => {
  const model = parse(`
system S { }
actor User { auth: session }
service UserCreator { kind: internal }
User -> CreateUser()
  --[default]--> [user-created { id }]
UserCreator -> SyncUser()
  --[default]--> [user-synced { id }]
`);
  assert.deepEqual(model.services.map((s) => s.name), ['UserCreator']);
  assert.equal(model.actorKind('UserCreator'), 'service');
  assert.equal(model.actorKind('User'), 'actor');
  assert.equal(model.commands[1].actor, 'UserCreator');
});
