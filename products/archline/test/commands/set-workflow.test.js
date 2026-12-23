// SetWorkflow: a workflow is choreographed or orchestrated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSetWorkflow, WORKFLOW_SET } from '../../src/domain/commands/set-workflow.js';
import { api, readModelKey } from '../support/archline.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const ctx = contexts();
const run = (state, fields) => decideSetWorkflow(state, { type: 'SetWorkflow', ...meta, ...fields }, meta);

test('the event is named architecture-workflow-set', () => {
  assert.equal(WORKFLOW_SET, 'architecture-workflow-set');
});

test('Given the workflow that starts with placeOrder When it is orchestrated Then one workflow-set event', () => {
  same(run(ctx, { workflow: 'placeOrder', style: 'orchestrated' }), accepted({ name: WORKFLOW_SET, workflow: 'placeOrder', style: 'orchestrated' }));
});

test('Given the contexts model When no workflow starts with the command Then workflow-unknown', () => {
  same(run(ctx, { workflow: 'shipParcel', style: 'orchestrated' }), refused('workflow-unknown', 'no workflow starts with shipParcel', { workflow: 'shipParcel' }));
});

test('Given the workflow When the style is unknown Then workflow-style-unknown', () => {
  same(run(ctx, { workflow: 'placeOrder', style: 'mesh' }), refused('workflow-style-unknown', 'unknown workflow style: mesh', { style: 'mesh' }));
});
