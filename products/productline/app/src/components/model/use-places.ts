import { useEffect, useMemo, useRef, useState } from "react";
import type { ModelView } from "@/hooks/use-model-view";
import type { DrawingEngine } from "@/lib/eventline-app";
import { statementAt, type Box, type Range } from "@/lib/model/board-lines";
import type { Diagram, Drawable } from "@/lib/model/board-view";
import type { Finding } from "@/lib/model/findings";
import { contextAt, contextsIn, drawnHere, EVERYTHING, keptBox, placeOf, shownIn, statementNames, type ContextRow, type Shown } from "@/lib/model/contexts-view";

const LOOSE = "What is outside any context is drawn with everything, because eventline has no drawing of it alone.";
const NO_ROWS: ContextRow[] = [];

/**
 * Which part of the model is drawn, the boxes in it, and the ways to go elsewhere: to a context, a name or a link's
 * target (spec 078 FR-040 to FR-043), or what a finding is about (User Story 7).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(M) per model read, where M = its size: the engine's contexts; O(B) per drawing where B = boxes
 * - Cyclomatic Complexity (CC): each function on its own: the hook 4, point 10, find 6, go and arrive 5, the rest at most 4; measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's hooks; e2e contexts.spec.ts, findings.spec.ts and links.spec.ts reach each branch; target >= 70%
 * - CRAP Score: at most 10.0 at full coverage; threshold <= 25
 * - Caching: the contexts, on the model
 */
export function usePlaces(engine: DrawingEngine | null, model: Drawable | null, v: ModelView) {
  const rows = useMemo(() => (engine && model ? engine.contexts(model) : NO_ROWS), [engine, model]);
  const names = useMemo(() => (model ? statementNames(model) : []), [model]);
  const shown = shownIn(rows, names, v.context);
  // One line about the last thing asked for, until the next.
  const [told, setTold] = useState("");
  const among = contextsIn(rows).join("\n");
  const named = names.join("\n");
  const ready = !!engine && !!model;
  useEffect(() => {
    // What a model opened on is kept as a choice, so typing does not change it (FR-041).
    if (ready) v.change({ context: { shown, among: among.split("\n"), names } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, shown, among, named]);

  const [held, setHeld] = useState<{ boxes: Box[]; at: string }>({ boxes: [], at: "" });
  const at = `${v.diagram} ${shown}`;
  const sought = useRef<{ id: string; name: string } | null>(null);
  // The lines of the finding that was pressed, in the text it was found in; its box, once its context is drawn.
  const [pointed, setPointed] = useState<{ range: Range; text: string } | null>(null);
  const awaited = useRef<number | null>(null);
  const arrive = (boxes: Box[]) => {
    const s = sought.current;
    sought.current = null;
    if (s && !s.id.startsWith("bnd:") && !boxes.some((b) => b.id === s.id)) setTold(`${s.name} is in the text, but not in this drawing.`);
  };

  const go = (to: { context: Shown; diagram?: Diagram; selected?: string | null }) => {
    setTold("");
    setPointed(null);
    v.change({
      diagram: to.diagram ?? v.diagram,
      selected: to.selected ?? null,
      context: { shown: to.context, among: contextsIn(rows), names },
      links: v.links && to.context === EVERYTHING,
      zoom: to.context === shown ? v.zoom : 1,
    });
  };

  const select = (id: string | null) => {
    setTold("");
    setPointed(null);
    v.change({ selected: id });
  };

  return {
    rows,
    shown,
    pointed,
    told,
    setTold,
    select,
    boxes: held.boxes,
    /** The boxes of a new drawing, and the one at the caret, if the reader is there. */
    drawn: (now: Box[], atCaret: string | null | undefined) => {
      const line = awaited.current;
      awaited.current = null;
      const asked = line === null ? atCaret : statementAt(now, line);
      v.change({ selected: asked !== undefined ? asked : keptBox(held.boxes, now, held.at === at, v.selected) });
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
    /** Selects what a finding is about, in its own context when another is drawn, and marks the finding's lines (User Story 7). */
    point: (f: Finding, text: string) => {
      const line = f.subject?.line ?? f.line!;
      const there = model && shown !== EVERYTHING ? contextAt(model, line) : undefined;
      if (there && there !== shown) {
        go({ context: there });
        awaited.current = line;
      } else {
        const id = statementAt(held.boxes, line);
        select(id);
        if (!id && shown !== EVERYTHING) setTold(`Line ${f.line} is not in this drawing. Choose Everything in the Context list to look for it there.`);
      }
      setPointed({ range: [f.line!, f.endLine ?? f.line!], text });
    },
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
