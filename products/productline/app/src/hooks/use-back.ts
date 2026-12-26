import { useEffect } from "react";

// The browser's Back and Forward between pages of the site, which happen without a beforeunload (spec 082 FR-012).
let page: { path: string; at: number; sure: () => boolean; again: () => void } | null = null;

// The router numbers its places in the history; a link to a part of the page adds one without a number.
const numberOf = (state: unknown) => (state as { idx?: number } | null)?.idx;

// Listens from the start, and frontline-main.tsx loads this first: a window calls its listeners in the order they were added, and the
// router's takes the page away at once.
addEventListener("popstate", (e) => {
  if (!page) return;
  const to = numberOf(e.state);
  if (location.pathname === page.path) {
    page.at = to ?? page.at;
    page.again();
  } else if (!page.sure()) {
    // The address has changed by now, so go back to this page's place. The router never hears of either.
    e.stopImmediatePropagation();
    history.go(page.at - (to ?? 0) || 1);
  }
});

/**
 * Asks `sure` before Back or Forward leaves this page for another one of the site; a No stays on it. A move within the page, such as the skip
 * link's, comes with the address of that time, so `again` writes the present one (spec 083 FR-014).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its effect 4 and the listener 7; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function useBack(sure: () => boolean, again: () => void) {
  useEffect(() => {
    page = { path: location.pathname, at: page?.at ?? numberOf(history.state) ?? 0, sure, again };
  });
  useEffect(() => () => { page = null; }, []);
}
