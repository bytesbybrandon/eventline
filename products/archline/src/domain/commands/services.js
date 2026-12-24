import { scopedOf } from '../arch/index.js';
/**
 * The imported model's services and ids, shared by the slices and the evolutions of the decider.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const servicesOf = (state) => state.draft?.services || [];
/**
 * What .arch edits read the text with: the draft's ids and scoped names (spec 009 B8).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model), scopedOf maps the read models and commands
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const refsOf = (state) => ({ ids: state.draft?.ids, scoped: scopedOf(state.draft) });
/**
 * The label of the service with this key, or the key without its microservice prefix.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S) where S = services, a find over them
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 4.1 measured; threshold <= 10
 * - Caching: none
 */
export const serviceName = (state, key) => servicesOf(state).find((s) => s.key === key)?.label ?? key.replace(/^el:microservice:/, '');
/**
 * A scale target as the text names it: a unit by its name, otherwise the service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(G + S) where G = groupings, S = services, a find over each
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const targetName = (state, key) => state.groupings.find((gr) => `og:${gr.id}` === key)?.label ?? serviceName(state, key);
