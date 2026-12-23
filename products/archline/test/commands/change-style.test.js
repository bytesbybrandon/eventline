// ChangeStyle: the communication mode axis of the style.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideChangeStyle, STYLE_CHANGED } from '../../src/domain/commands/change-style.js';
import { initialState } from '../../src/domain/decider.js';
import { meta, refused, accepted, none, same } from '../support/decisions.js';

const change = (mode) => decideChangeStyle(initialState(), { type: 'ChangeStyle', mode, ...meta }, meta);

test('the event is named architecture-style-changed', () => {
  assert.equal(STYLE_CHANGED, 'architecture-style-changed');
});

test('Given eda When the style is changed to eda Then no events', () => {
  same(change('eda'), none);
});

test('Given eda When the style is changed to request-response Then one style-changed event', () => {
  same(change('request-response'), accepted({ name: STYLE_CHANGED, mode: 'request-response' }));
});

test('Given any document When an unknown style is requested Then mode-unknown and no events', () => {
  same(change('mesh'), refused('mode-unknown', 'unknown mode: mesh', { mode: 'mesh' }));
});
