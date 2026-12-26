import { useState } from "react";
import type { ProjectTab } from "@/hooks/use-project";
import type { Diagram } from "@/lib/model/board-view";
import type { Zoom } from "@/lib/model/board-zoom";
import type { Profile } from "@/lib/model/findings";
import type { Choice } from "@/lib/model/contexts-view";
import { sideOf } from "@/lib/model/side";
import { prefKey, type Preference } from "@/lib/preferences";
import { reportError } from "@/lib/report-error";

/** How the open project is looked at; it lasts as long as the project is open in this tab (spec 078 data-model.md View). */
export interface View {
  /** The id of the selected box. */
  selected: string | null;
  diagram: Diagram;
  zoom: Zoom;
  /** The context, the overview or everything; undefined until a model decides. */
  context?: Choice;
  /** Links between the diagrams are drawn. */
  links: boolean;
  /** The panel under the drawing is open. */
  unfolded: boolean;
  /** Which of eventline's checks run. */
  profile: Profile;
}
const START: View = { selected: null, diagram: "eventmodel", zoom: 1, links: false, unfolded: false, profile: "core" };

export type ModelView = ReturnType<typeof useModelView>;

/** The selected name and the shown side, in one place that needs no drawing, so another aspect can share them (spec 078 FR-024). */
export function useModelView(p: ProjectTab) {
  const [held, setHeld] = useState({ serial: p.serial, view: START });
  const view = held.serial === p.serial ? held.view : START;
  const change = (patch: Partial<View>) =>
    setHeld((h) => ({ serial: p.serial, view: { ...(h.serial === p.serial ? h.view : START), ...patch } }));
  return { ...view, change, side: sideOf(p.side, p.on), showSide: p.showSide };
}

// Choices made since the page opened, for a browser that stores nothing.
const made = new Map<Preference, string>();
function readChoice(name: Preference) {
  try {
    return made.get(name) ?? window.localStorage.getItem(prefKey(name));
  } catch (error) {
    reportError(error, "a display choice couldn't be read");
    return null;
  }
}

/** A display choice kept in this browser (spec 078 FR-016): what was saved, or null, and how to change it. */
export function useChoice(name: Preference) {
  const [value, setValue] = useState(() => readChoice(name));
  const choose = (next: string) => {
    made.set(name, next);
    setValue(next);
    try {
      window.localStorage.setItem(prefKey(name), next);
    } catch (error) {
      // Storage is unavailable: the choice lasts until the page closes.
      reportError(error, "a display choice couldn't be saved");
    }
  };
  return [value, choose] as const;
}
