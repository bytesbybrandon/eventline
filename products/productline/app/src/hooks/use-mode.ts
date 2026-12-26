import { useSyncExternalStore } from "react";
import { prefKey } from "@/lib/preferences";
import { reportError } from "@/lib/report-error";

export type Mode = "dark" | "light";

// The page's own attribute is the mode: vite.config.ts's MODE_FIRST sets it before the first paint, and productline.css reads it.
const root = document.documentElement;
const watchers = new Set<() => void>();
const current = (): Mode => (root.dataset.mode === "light" ? "light" : "dark");
function watch(told: () => void) {
  watchers.add(told);
  return () => void watchers.delete(told);
}

function setMode(mode: Mode) {
  root.dataset.mode = mode;
  watchers.forEach((told) => told());
  try {
    window.localStorage.setItem(prefKey("mode"), mode);
  } catch (error) {
    // Storage is unavailable: the mode lasts until the page closes.
    reportError(error, "the light or dark mode couldn't be saved");
  }
}

/** The page's mode, dark or light, and the switch to the other one (spec 078 FR-066). */
export function useMode() {
  const mode = useSyncExternalStore(watch, current);
  const other: Mode = mode === "dark" ? "light" : "dark";
  return { mode, other, switchMode: () => setMode(other) };
}
