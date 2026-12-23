// SetDeadLetter: after how many tries a message goes to the dead-letter queue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetDeadLetter, DEAD_LETTER_SET } from '../../src/domain/commands/set-dead-letter.js';
import { MAX_ATTEMPTS } from '../../src/domain/failure.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetDeadLetter(state, { type: 'SetDeadLetter', ...meta, ...fields }, meta);

// B7 (spec 009 FR-015): one concept per segment, where Dyad wrote architecture-dead-letter-set.
test('the event is named architecture-deadletter-set', () => {
  assert.equal(DEAD_LETTER_SET, 'architecture-deadletter-set');
});

test('Given any document When messages dead-letter after 3 tries, or the line is cleared Then one dead-letter-set event', () => {
  same(run(ctx, { after: 3 }), accepted({ name: DEAD_LETTER_SET, after: 3 }));
  same(run(ctx, { after: null }), accepted({ name: DEAD_LETTER_SET, after: null }));
});

test('Given any document When the number of tries is not 1 to the most Then attempts-invalid', () => {
  for (const after of [0, MAX_ATTEMPTS + 1, 1.5]) same(run(ctx, { after }), refused('attempts-invalid', `the number of tries must be a whole number from 1 to ${MAX_ATTEMPTS}`, { after }));
});
