// ImportDraft: a model imported from eventline replaces the last one and the choices made about it.
import { ok } from '../result.js';

export const DRAFT_IMPORTED = 'architecture-draft-imported';

export const decideImportDraft = (state, command, meta) => ok([{ ...meta, name: DRAFT_IMPORTED, source: command.source, draft: command.draft }]);
