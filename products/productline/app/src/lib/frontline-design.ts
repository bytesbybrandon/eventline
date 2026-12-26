// The one adapter over frontline's full design (spec 083): apart from frontline.ts, so the landing page does not load it.
// Type-strippable with no @/ import, so node --test runs it.
import { CSS, PLAIN, TOKENS, drawPage, drawScreen, readTokens, writeTokens } from "frontline-axi/design";
import type { Theme, Tokens } from "frontline-axi/design";

export { CSS, drawPage, drawScreen, readTokens };
export type { Theme, Tokens };
const NAMES = TOKENS.length;
/** The plain theme as a file to start from. */
export const STARTER = writeTokens(PLAIN);

export const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** What a tokens file sets, in one line (spec 083 FR-009). */
export function setBy(read: Tokens): string {
  const changed = read.contrast.filter((c) => c.changed).length;
  const notes = [read.unused.count && `${read.unused.count} not used`, changed && `${many(changed, "color")} changed for contrast`].filter(Boolean);
  return [`tokens.json sets ${read.rows.filter((r) => r.from === "file").length} of ${NAMES} names`, ...notes].join(", ") + ".";
}
