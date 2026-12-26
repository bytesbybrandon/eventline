// What leads to a box and what it leads to (spec 078 FR-021), as eventline's playground traces it.
import type { Box } from "./board-lines.ts";

export interface Arrow {
  from: string;
  to: string;
}

function walk<A extends Arrow>(start: string, arrows: A[], from: "from" | "to", to: "from" | "to") {
  const next = new Map<string, A[]>();
  for (const a of arrows) next.set(a[from], [...(next.get(a[from]) ?? []), a]);
  const seen = new Set([start]);
  const used = new Set<A>();
  // A Set's loop also reaches what is added while it runs.
  for (const id of seen) {
    for (const a of next.get(id) ?? []) {
      used.add(a);
      seen.add(a[to]);
    }
  }
  return { seen, used };
}

/** Every box and arrow before and after `id`. */
export function lineage<A extends Arrow>(id: string, arrows: A[]): { boxes: Set<string>; arrows: Set<A> } {
  const up = walk(id, arrows, "to", "from");
  const down = walk(id, arrows, "from", "to");
  return { boxes: new Set([...up.seen, ...down.seen]), arrows: new Set([...up.used, ...down.used]) };
}

/**
 * What the trace line says after the box's name: what it is, what feeds it and what reads it.
 *
 * # Performance & Risk Budget
 * - Tier: P1
 * - Complexity: O(E) where E = arrows
 * - Cyclomatic Complexity (CC): 8 measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: every branch in test/board-trace.test.ts; target >= 80%
 * - CRAP Score: 8.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function traceWords(box: Box, repeat: boolean, arrows: Arrow[], boxes: Map<string, Box>): string {
  const label = (id: string) => boxes.get(id)?.label ?? id;
  const names = (key: "from" | "to", at: "from" | "to") => [...new Set(arrows.filter((a) => a[at] === box.id).map((a) => label(a[key])))].join(", ");
  const by = names("from", "to");
  const to = names("to", "from");
  const kind = box.kind === "view" ? "read model" : box.kind;
  const what = ` is ${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind}${repeat ? " (repeat)" : ""}.`;
  if (!by && !to) return `${what} Nothing links to it in this model.`;
  return what + (by && ` Fed by ${by}.`) + (to && ` Read by ${to}.`);
}
