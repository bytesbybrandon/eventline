import { useState } from "react";
import { reportError } from "@/lib/report-error";
import { prefKey } from "@/lib/preferences";

// In rem, so the drawers follow the text size. The narrowest is the default width, w-drawer in tailwind.config.ts.
export const DRAWER_MIN = 22.5;
export const DRAWER_MAX = 48;

const clamp = (rem: number) => Math.min(DRAWER_MAX, Math.max(DRAWER_MIN, Math.round(rem * 4) / 4));

function initial(key: string) {
  try {
    const saved = Number(window.localStorage.getItem(key));
    if (saved) return clamp(saved);
  } catch (error) {
    reportError(error, "the drawer width couldn't be read");
  }
  return DRAWER_MIN;
}

/** The width of a side drawer on wide screens, in rem, as last set in this browser. `save` stores it. */
export function useDrawerWidth(side: "left" | "right") {
  const key = prefKey(`drawer.${side}`);
  const [width, setWidth] = useState(() => initial(key));
  const change = (rem: number) => setWidth(clamp(rem));
  const save = (rem: number) => {
    try {
      window.localStorage.setItem(key, String(clamp(rem)));
    } catch (error) {
      // Storage is unavailable: the width lasts until the page closes.
      reportError(error, "the drawer width couldn't be saved");
    }
  };
  return { width, change, save };
}
