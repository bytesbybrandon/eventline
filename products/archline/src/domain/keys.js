// Draft keys for eventline elements, made only here (spec 009 FR-019). An element with an eventline @id is keyed by it, so
// a rename keeps its node and position (B9); else by its name, qualified with its context, so a second one of the name in
// another context doesn't move it (B8).
/**
 * The draft key of an element of a role, by its name, lower-cased.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const elementKey = (role, name) => `el:${role}:${String(name).toLowerCase()}`;
/**
 * The draft key of an element: by its eventline id, else its name qualified with its context.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const draftKey = (role, { id, name, context }) => elementKey(role, id ? `#${id}` : context ? `${context}.${name}` : name);
