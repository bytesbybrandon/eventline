// What the frontline page works out from the engine's data, as the mock's render.js and app.js do from its hand-written models
// (spec 075, data-model.md). Pure and type-strippable, so test/frontline.test.js runs it in node.
import type { CoverageItem, Screen } from "./frontline.ts";

// The devices a screen is judged on, in CSS pixels, and how wide its thumbnail is (the mock's SIZES).
export const SIZES = {
  desktop: { w: 1280, h: 800, thumb: 432 },
  tablet: { w: 820, h: 1180, thumb: 272 },
  phone: { w: 390, h: 844, thumb: 208 },
} as const;
export type Size = keyof typeof SIZES;

export interface State { id: string; label: string; gap: boolean }

/**
 * The states a screen can be in, each from a line of the model: Normal, Catching up for an async read model, Empty for a list,
 * and one per refusal code. A state is a gap when the model has no text for it.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view helper)
 * - Complexity: O(p + r) where p, r = parts and refusals on the screen
 * - Cyclomatic Complexity (CC): 10 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: 100% from test/frontline.test.js; target >= 70%
 * - CRAP Score: 10.0; threshold <= 25
 * - Caching: none
 */
export function statesOf(screen: Screen): State[] {
  const out: State[] = [{ id: "normal", label: "Normal", gap: false }];
  for (const p of screen.parts) {
    if (p.kind === "view" && p.async) out.push({ id: `lag:${p.name}`, label: "Catching up", gap: false });
    if (p.kind === "view" && (p.returns === "list" || p.returns === "page")) out.push({ id: `empty:${p.name}`, label: `Empty ${p.name}`, gap: p.empty === null });
  }
  for (const p of screen.parts) {
    if (p.kind === "command") for (const r of p.refusals) out.push({ id: `reject:${r.code}`, label: r.code, gap: r.message === null });
  }
  return out;
}

/** A screen's name in the address and the tabs. A suggestion can have the name of a stated screen, so it says that it is one. */
export const idOf = (all: Screen[], s: Screen): string => (s.stated || !all.some((o) => o.stated && o.name === s.name) ? s.name : `${s.name} (suggested)`);

/** How many red marks a screen carries: the coverage findings that name it, and its own and its parts' gaps. */
export function gapsOn(coverage: CoverageItem[], screen: Screen): number {
  const named = coverage.reduce((n, i) => n + i.entries.filter((e) => e.screen === screen.name).length, 0);
  const own = screen.parts.reduce((n, p) => n + p.gaps.length + (p.kind === "command" && p.success ? 1 : 0), 0);
  return named + screen.gaps.length + own;
}

export interface Address { model: string; screen: string | null; state: string; size: Size }

/** The page's place, read from the address; anything unknown falls back to the first example on desktop with no screen open. */
export function readAddress(search: string, models: readonly string[]): Address {
  const q = new URLSearchParams(search);
  const size = q.get("size") ?? "";
  return {
    model: models.includes(q.get("model") ?? "") ? (q.get("model") as string) : models[0],
    screen: q.get("screen"),
    state: q.get("state") ?? "normal",
    size: Object.keys(SIZES).includes(size) ? (size as Size) : "desktop",
  };
}

/** The address for a place, leaving out what is the default, as the mock does. */
export function writeAddress(a: Address): string {
  const q = new URLSearchParams({ model: a.model });
  if (a.size !== "desktop") q.set("size", a.size);
  if (a.screen) q.set("screen", a.screen);
  if (a.state !== "normal") q.set("state", a.state);
  return `?${q}`;
}
