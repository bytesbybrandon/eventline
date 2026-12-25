type Entry = { text: string; model: unknown; error?: undefined } | { text: string; model?: undefined; error: unknown };

/**
 * One parse per text (spec 074 FR-053, research R2): a parse that keeps the two most recently asked texts, the current text and `drawn`,
 * with the model or the error each gave, and returns or rethrows the kept one. Callers only read the model.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every redraw and status update)
 * - Complexity: O(1) on a hit, one parse on a miss
 * - Cyclomatic Complexity (CC): 4 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: every branch in test/parse-cache.test.ts; target >= 80%
 * - CRAP Score: 4.0 at full coverage; threshold <= 15
 * - Caching: the two most recent texts
 */
export function createParseCache<M>(parse: (text: string) => M): (text: string) => M {
  let entries: Entry[] = [];
  return (text: string) => {
    let hit = entries.find((e) => e.text === text);
    if (!hit) {
      try {
        hit = { text, model: parse(text) };
      } catch (error) {
        hit = { text, error };
      }
    }
    // The most recently asked first, so `drawn`, asked on every redraw, stays while the current text changes.
    entries = [hit, ...entries.filter((e) => e !== hit)].slice(0, 2);
    if (hit.error !== undefined) throw hit.error;
    return hit.model as M;
  };
}
