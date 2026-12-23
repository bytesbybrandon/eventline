// ImportDraft: an eventline model becomes the document's draft. The command itself has no rejection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideImportDraft, DRAFT_IMPORTED } from '../../src/domain/commands/import-draft.js';
import { importEventlineDsl } from '../../src/adapters/eventline.js';
import { api, draftOf } from '../support/new-api.js';
import { dsl, parse } from '../support/scenarios.js';
import { meta, accepted, same } from '../support/decisions.js';

test('the event is named architecture-draft-imported', () => {
  assert.equal(DRAFT_IMPORTED, 'architecture-draft-imported');
});

test('Given any document When a draft is imported Then one draft-imported event with its source and draft', () => {
  const d = draftOf(dsl('contexts.dsl'), 'contexts');
  same(decideImportDraft(api.baseline(), { type: 'ImportDraft', ...meta, ...d }, meta), accepted({ name: DRAFT_IMPORTED, source: d.source, draft: d.draft }));
});

// Integration test (spec 008, US1 AC1): bad text is refused by the import adapter, before any command.
test('ImportDraft: bad eventline text is refused by the import adapter with eventline-dsl-invalid', () => {
  assert.equal(importEventlineDsl('this is not eventline (', { parse, name: 'bad' }).error.code, 'eventline-dsl-invalid');
});
