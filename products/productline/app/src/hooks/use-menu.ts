import { useEffect, useRef, useState } from "react";

/**
 * A menu under its button: Esc closes it and gives the button the focus back, and a click or the focus going elsewhere closes it.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its handlers at most 2; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function useMenu() {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!on) return;
    const out = (e: Event) => { if (!root.current!.contains(e.target as Node)) setOn(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOn(false);
      button.current!.focus();
    };
    document.addEventListener("pointerdown", out);
    document.addEventListener("focusin", out);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("focusin", out);
      document.removeEventListener("keydown", key);
    };
  }, [on]);
  /** Closes the menu before a choice acts, with the focus on its button. */
  const close = () => {
    setOn(false);
    button.current!.focus();
  };
  return { on, setOn, root, button, close };
}
