// Whole-result checks for the command scenarios (spec 008, US1): values and key order both count.
import assert from 'node:assert/strict';
import { api } from './new-api.js';
import { dsl } from './scenarios.js';

export const meta = { id: 'e1', at: 't' };
export const refused = (code, message, details = {}) => ({ ok: false, error: { kind: 'BusinessError', code, message, details } });
export const accepted = (...events) => ({ ok: true, value: events.map((e) => ({ ...meta, ...e })) });
export const none = { ok: true, value: [] };
export const same = (actual, expected) => {
  assert.deepEqual(actual, expected);
  assert.equal(JSON.stringify(actual), JSON.stringify(expected));
};
export const key = (n) => `el:microservice:${n}`;
// Three contexts in microservices: the state the grouping, scaling and .arch scenarios start from.
export const contexts = () => api.importInto(api.setTopology(api.baseline(), 'microservices'), dsl('contexts.dsl'), 'contexts');
