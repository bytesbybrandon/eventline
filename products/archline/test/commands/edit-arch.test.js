// EditArch: text typed by the user, refused while it has an error.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decideEditArch, ARCH_EDITED } from '../../src/domain/commands/edit-arch.js';
import { parseArch, archReferences } from '../../src/domain/arch/index.js';
import { meta, refused, accepted, none, same, contexts } from '../support/decisions.js';

const ctx = contexts();
const editArch = (state, text) => decideEditArch(state, { type: 'EditArch', text, ...meta }, meta);
// Every finding of the text against the imported model's names, warnings included, as Dyad reports them.
const diagnostics = (text) => parseArch(text, archReferences(ctx.draft)).diagnostics;

test('the event is named architecture-text-edited', () => {
  assert.equal(ARCH_EDITED, 'architecture-text-edited');
});

test('Given the contexts document When a comment is added to the text Then one text-edited event with the new text', () => {
  const text = `${ctx.arch}// placed by hand\n`;
  same(editArch(ctx, text), accepted({ name: ARCH_EDITED, text }));
});

test('Given any document When the text is not a string Then arch-invalid', () => {
  same(editArch(ctx, 42), refused('arch-invalid', 'the architecture text must be a string'));
});

test('Given the contexts document When the text has an error Then arch-invalid names the line of the first error', () => {
  const text = `${ctx.arch}style mesh\n`;
  same(editArch(ctx, text), refused('arch-invalid', 'line 5: style is already set on line 4; write one style line', { diagnostics: diagnostics(text) }));
});

test('Given the contexts document When the same text is sent Then no events', () => {
  same(editArch(ctx, ctx.arch), none);
});
