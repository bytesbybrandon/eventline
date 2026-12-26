import { useState } from "react";
import { reportError } from "@/lib/report-error";

// The model pane's width in pixels and whether it shows, as last set in this browser (spec 081 FR-013, FR-014).
// The keys are frontline's own: archline and productline keep theirs on the same origin.
const WIDTH = "frontline.model-width";
const HIDDEN = "frontline.model-hidden";
export const MIN_WIDTH = 200;
/** The same share of the window as the limit in frontline.css. */
export const maxWidth = () => Math.round(window.innerWidth * 0.45);

function stored<T>(run: (store: Storage) => T): T | null {
  try {
    return run(window.localStorage);
  } catch (error) {
    // Storage is unavailable: the pane stays as set until the page closes.
    reportError(error, "the model pane couldn't be remembered");
    return null;
  }
}

/** The pane's width, null for the default, and whether it is hidden. `save` keeps the width; `change` only shows it, as during a drag. */
export function useModelPane() {
  const [width, setWidth] = useState(() => stored((s) => Number(s.getItem(WIDTH))) || null);
  const [hidden, setHidden] = useState(() => stored((s) => s.getItem(HIDDEN)) === "1");
  const change = (px: number) => {
    const to = Math.round(Math.min(maxWidth(), Math.max(MIN_WIDTH, px)));
    setWidth(to);
    return to;
  };
  const save = (px: number) => stored((s) => s.setItem(WIDTH, String(px)));
  const reset = () => {
    setWidth(null);
    stored((s) => s.removeItem(WIDTH));
  };
  const hide = (on: boolean) => {
    setHidden(on);
    stored((s) => (on ? s.setItem(HIDDEN, "1") : s.removeItem(HIDDEN)));
  };
  return { width, hidden, change, save, reset, hide };
}
