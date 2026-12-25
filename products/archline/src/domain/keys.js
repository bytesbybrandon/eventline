// Draft keys for eventline elements, made only here (spec 009 FR-019). An element with an eventline @id is keyed by it, so
// a rename keeps its node and position (B9); else by its name, qualified with its context, so a second one of the name in
// another context doesn't move it (B8). Services, workers and actors are keyed by @id too (spec 011).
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
/**
 * The id the draft's ids give an element of one of these kinds with this name, ignoring case, or undefined.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) where i = ids, a find over them
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 8
 * - Branch Coverage: 100% from the spec 011 tests; target >= 90%
 * - CRAP Score: 3.0 from those two; threshold <= 10
 * - Caching: none
 */
export const idNamed = (ids, kinds, name) => {
  const lower = String(name).toLowerCase();
  return (ids || []).find((x) => kinds.includes(x.kind) && x.name.toLowerCase() === lower)?.id;
};
/**
 * The key of a service or worker an .arch line names: by the id the draft gives that name, else by the name, so a line
 * written by name and one written by #id reach the same key (spec 011 FR-002).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) where i = ids, from idNamed
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 8
 * - Branch Coverage: 100% from the spec 011 tests; target >= 90%
 * - CRAP Score: 1.0 from those two; threshold <= 10
 * - Caching: none
 */
export const namedKey = (role, kinds, name, ids) => draftKey(role, { id: idNamed(ids, kinds, name), name });
