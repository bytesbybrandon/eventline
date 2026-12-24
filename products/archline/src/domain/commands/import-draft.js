// ImportDraft: a model imported from eventline replaces the last one and the choices made about it.
import { ok } from '../result.js';

export const DRAFT_IMPORTED = 'architecture-draft-imported';

/**
 * Decides an import, which always records the imported source and draft.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const decideImportDraft = (state, command, meta) => ok([{ ...meta, name: DRAFT_IMPORTED, source: command.source, draft: command.draft }]);
