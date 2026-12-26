import { useEffect, useMemo, useRef, useState } from "react";
import type { ModelView } from "@/hooks/use-model-view";
import type { DrawingEngine } from "@/lib/eventline-app";
import type { Box } from "@/lib/model/board-lines";
import type { Diagram, Drawable } from "@/lib/model/board-view";
import { contextsIn, drawnHere, EVERYTHING, keptBox, placeOf, shownIn, type ContextRow, type Shown } from "@/lib/model/contexts-view";

const LOOSE = "What is outside any context is drawn with everything, because eventline has no drawing of it alone.";
const NO_ROWS: ContextRow[] = [];

/**
 * Which part of the model is drawn, the boxes in it, and the ways to go elsewhere: to a context, a name or a link's
 * target (spec 078 FR-040 to FR-043).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(M) per model read, where M = its size: the engine's contexts; O(B) per drawing where B = boxes
 * - Cyclomatic Complexity (CC): each function on its own: the hook 3, find 6, go and arrive 5, the rest at most 4; measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's hooks; e2e contexts.spec.ts and links.spec.ts reach each branch; target >= 70%
 * - CRAP Score: at most 6.0 at full coverage; threshold <= 25
 * - Caching: the contexts, on the model
 */
export function usePlaces(engine: DrawingEngine | null, model: Drawable | null, v: ModelView) {
  const rows = useMemo(() => (engine && model ? engine.contexts(model) : NO_ROWS), [engine, model]);
  const shown = shownIn(rows, v.context);
  // One line about the last thing asked for, until the next.
  const [told, setTold] = useState("");
  const among = contextsIn(rows).join("\n");
  const ready = !!engine && !!model;
  useEffect(() => {
    // What a model opened on is kept as a choice, so typing does not change it (FR-041).
    if (ready) v.change({ context: { shown, among: among.split("\n") } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, shown, among]);

  const [held, setHeld] = useState<{ boxes: Box[]; at: string }>({ boxes: [], at: "" });
  const at = `${v.diagram} ${shown}`;
  const sought = useRef<{ id: string; name: string } | null>(null);
  const arrive = (boxes: Box[]) => {
    const s = sought.current;
    sought.current = null;
    if (s && !s.id.startsWith("bnd:") && !boxes.some((b) => b.id === s.id)) setTold(`${s.name} is in the text, but not in this drawing.`);
  };

  const go = (to: { context: Shown; diagram?: Diagram; selected?: string | null }) => {
    setTold("");
    v.change({
      diagram: to.diagram ?? v.diagram,
      selected: to.selected ?? null,
      context: { shown: to.context, among: contextsIn(rows) },
      links: v.links && to.context === EVERYTHING,
      zoom: to.context === shown ? v.zoom : 1,
    });
  };

  return {
    rows,
    shown,
    told,
    setTold,
    boxes: held.boxes,
    /** The boxes of a new drawing, and the one at the caret, if the reader is there. */
    drawn: (now: Box[], atCaret: string | null | undefined) => {
      v.change({ selected: atCaret !== undefined ? atCaret : keptBox(held.boxes, now, held.at === at, v.selected) });
      setHeld({ boxes: now, at });
      arrive(now);
    },
    /** Opens a context, the overview or everything. */
    open: (context: Shown) => {
      const known = !context || contextsIn(rows).includes(context);
      go({ context: known ? context : EVERYTHING, selected: v.selected }); // kept when it is drawn there too
      if (!known) setTold(LOOSE);
    },
    follow: (diagram: Diagram, node: string | null) => go({ context: EVERYTHING, diagram, selected: node }),
    /** Selects a name, where it is drawn if it is not drawn here, and gives its line. */
    find: (name: string): { box?: Box; line?: number } => {
      const place = engine && model && placeOf(model, name, engine.contextOf(model, name), rows);
      if (!place) return {};
      const here = held.boxes.find((b) => b.id === place.id);
      const stays = drawnHere(place, here, v.diagram, shown);
      go({ ...place, context: stays ? shown : place.context, selected: place.id });
      sought.current = { id: place.id, name };
      if (stays) arrive(held.boxes);
      return { box: here, line: place.line };
    },
  };
}
export type Places = ReturnType<typeof usePlaces>;
