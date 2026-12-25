import { useState } from "react";
import { reportError } from "@/lib/report-error";
import { prefKey } from "@/lib/preferences";

const KEY = prefKey("animate");

function initial() {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved) return saved === "on";
  } catch (error) {
    // Storage is unavailable: fall through to the system setting.
    reportError(error, "the animation choice couldn't be read");
  }
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Whether the diagram shows moving traffic: the choice made in this browser, else the system's motion setting. */
export function useAnimatePreference() {
  const [animate, setAnimate] = useState(initial);
  const choose = (next: boolean) => {
    setAnimate(next);
    try {
      window.localStorage.setItem(KEY, next ? "on" : "off");
    } catch (error) {
      // Storage is unavailable: the choice lasts until the page closes.
      reportError(error, "the animation choice couldn't be saved");
    }
  };
  return [animate, choose] as const;
}
