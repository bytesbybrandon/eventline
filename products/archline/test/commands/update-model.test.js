// UpdateModel: a new version of the imported model swaps the draft and keeps the work done on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideUpdateModel, MODEL_UPDATED } from '../../src/domain/commands/update-model.js';
import { api, draftOf } from '../support/new-api.js';
import { dsl } from '../support/scenarios.js';
import { meta, refused, accepted, none, same, key, contexts } from '../support/decisions.js';

const update = (state, d) => decideUpdateModel(state, { type: 'UpdateModel', ...meta, ...d }, meta);
const ctx = contexts();

test('the event is named architecture-model-updated', () => {
  assert.equal(MODEL_UPDATED, 'architecture-model-updated');
});

test('Given no imported model When the model is updated Then model-missing and no events', () => {
  same(update(api.baseline(), draftOf(dsl('contexts.dsl'), 'contexts')), refused('model-missing', 'there is no imported model to update; import one first'));
});

test('Given an imported model When the identical model is sent Then no events', () => {
  same(update(ctx, draftOf(dsl('contexts.dsl'), 'contexts')), none);
});

test('Given an imported model When a changed model is sent Then one model-updated event with its source and draft', () => {
  const d = draftOf(dsl('contexts-shrunk.dsl'), 'contexts');
  same(update(ctx, d), accepted({ name: MODEL_UPDATED, source: d.source, draft: d.draft }));
});

test('Given an imported model When an update has no source Then one model-updated event', () => {
  same(update(ctx, {}), accepted({ name: MODEL_UPDATED, source: undefined, draft: undefined }));
});

// Integration test (spec 008, US1 AC1): the handlers fold the event, so this runs evolve too.
test('a real model update keeps requirements, positions, the .arch text and fixed counts', () => {
  const before = api.move(api.apply(api.scale(ctx, key('orders'), 4), 'users', { from_rps: 20, to_rps: 800 }), key('orders'), { x: 40, y: 60 });
  const after = api.update(before, dsl('contexts-shrunk.dsl'), 'contexts');
  assert.deepEqual(after.requirements, before.requirements);
  assert.deepEqual(after.positions, before.positions);
  assert.equal(after.arch, before.arch);
  assert.equal(after.scaling[key('orders')], 4);
  assert.notDeepEqual(after.draft, before.draft);
});
