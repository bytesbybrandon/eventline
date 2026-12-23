// ImportDraft: an eventline model becomes the document's draft; the import adapter has already checked the text.
import { ok } from '../result.js';

export const DRAFT_IMPORTED = 'architecture-draft-imported';

/**
 * Decides ImportDraft: one draft-imported event carrying the source and the translated draft.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 1.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decideImportDraft(state, command, meta) {
  return ok([{ ...meta, name: DRAFT_IMPORTED, source: command.source, draft: command.draft }]);
}
