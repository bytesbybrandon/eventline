// The imported model's services, shared by the slices that check service keys and by evolve.
/**
 * The imported model's services, or none before a model is imported.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured by `npm run measure`; target <= 8
 * - Branch Coverage: 100% measured by `npm run measure`; target >= 90%
 * - CRAP Score: 3.0 measured by `npm run measure`; threshold <= 10
 * - Caching: none
 */
export const servicesOf = (state) => state.draft?.services || [];
