// SetUndo: the command that takes a step back, or none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetUndo, UNDO_SET } from '../../src/domain/commands/set-undo.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetUndo(state, { type: 'SetUndo', ...meta, ...fields }, meta);

test('the event is named architecture-undo-set', () => {
  assert.equal(UNDO_SET, 'architecture-undo-set');
});

test('Given placeOrder When shipParcel undoes it, it stands, or it is undecided Then one undo-set event', () => {
  same(run(ctx, { command: 'placeOrder', by: 'shipParcel' }), accepted({ name: UNDO_SET, command: 'placeOrder', by: 'shipParcel' }));
  same(run(ctx, { command: 'placeOrder', by: 'none' }), accepted({ name: UNDO_SET, command: 'placeOrder', by: 'none' }));
  same(run(ctx, { command: 'placeOrder' }), accepted({ name: UNDO_SET, command: 'placeOrder', by: null }));
});

test('Given the contexts model When either command is unknown Then operation-unknown', () => {
  same(run(ctx, { command: 'nope', by: 'none' }), refused('operation-unknown', 'the imported model has no command nope', { operation: 'nope' }));
  same(run(ctx, { command: 'placeOrder', by: 'nope' }), refused('operation-unknown', 'the imported model has no command nope', { operation: 'nope' }));
});

test('Given placeOrder When it undoes itself Then undo-itself', () => {
  same(run(ctx, { command: 'placeOrder', by: 'placeOrder' }), refused('undo-itself', "placeOrder can't undo itself"));
});
