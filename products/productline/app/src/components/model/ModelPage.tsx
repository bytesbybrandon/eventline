import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { EditorHandle } from "@/components/model/ModelEditor";
import { ModelPanel } from "@/components/productline/ModelPanel";
import { SideSwitch } from "@/components/productline/SideSwitch";
import { useChoice, type ModelView } from "@/hooks/use-model-view";
import type { ProjectTab } from "@/hooks/use-project";
import { blockSpans, loadEngine } from "@/lib/eventline-app";
import { boxAt, linesOf, litLines, renamed, type Box } from "@/lib/model/board-lines";
import type { Drawable } from "@/lib/model/board-view";
import { SPLIT, splitKey, splitOf } from "@/lib/model/split";
import { reportError } from "@/lib/report-error";
import "./model-page.css";

// The drawing and eventline's engine, once per page and after it (spec 078 FR-003); after a failure, again when asked.
const fetchDrawing = () => Promise.all([import("@/components/model/ModelBoard"), loadEngine()]).then(([m, engine]) => ({ Board: m.ModelBoard, engine }));
type Drawing = Awaited<ReturnType<typeof fetchDrawing>>;
let loaded: Drawing | null = null;

function useDrawing() {
  const [state, setState] = useState<Drawing | "waiting" | "failed">(loaded ?? "waiting");
  useEffect(() => {
    if (state !== "waiting") return;
    let left = false;
    fetchDrawing().then(
      (drawing) => {
        loaded = drawing;
        if (!left) setState(drawing);
      },
      (error) => {
        reportError(error, "the drawing couldn't be loaded");
        if (!left) setState("failed");
      },
    );
    return () => {
      left = true;
    };
  }, [state]);
  return [state, () => setState("waiting")] as const;
}

/**
 * The edge between the text and the drawing (spec 078 FR-031): dragged, moved by key, or put back with a double click.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(1) per event
 * - Cyclomatic Complexity (CC): 2 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e layout.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Edge({ value, onChange, controls }: { value: number; onChange: (percent: number) => void; controls: string }) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Width of the text"
      aria-controls={controls}
      aria-valuenow={value}
      aria-valuemin={SPLIT.min}
      aria-valuemax={SPLIT.max}
      aria-valuetext={`${value}% of the window`}
      tabIndex={0}
      title="Drag to resize. Double-click for the default width."
      className="mp-edge"
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.focus();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const panes = e.currentTarget.parentElement!.getBoundingClientRect();
        onChange(splitOf(((e.clientX - panes.left) / panes.width) * 100));
      }}
      onDoubleClick={() => onChange(SPLIT.start)}
      onKeyDown={(e) => {
        const next = splitKey(e.key, e.shiftKey, value);
        if (next === null) return;
        e.preventDefault();
        onChange(next);
      }}
    />
  );
}

/**
 * The Model page (spec 078 User Stories 1, 2 and 4): the text, the edge and the drawing, and what goes between the two.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(T) per key while a box is selected, where T = text length: its lines are followed to where they are now
 * - Cyclomatic Complexity (CC): 11 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e drawing.spec.ts, drawing-lines.spec.ts and layout.spec.ts reach each branch; target >= 70%
 * - CRAP Score: 11.0 at full coverage; threshold <= 25
 * - Caching: the selected box's lines, on the drawing and the text
 */
export function ModelPage({ p, v, textless, onHide }: { p: ProjectTab; v: ModelView; textless: boolean; onHide: (hide: boolean) => void }) {
  const textId = useId();
  const editor = useRef<EditorHandle>(null);
  const [split, saveSplit] = useChoice("split");
  const [drawing, retry] = useDrawing();
  const [boxes, setBoxes] = useState<Box[]>([]);
  const text = p.record.text;
  const model = p.names as Drawable | null;
  const percent = splitOf(split === null ? NaN : Number(split));

  const box = boxes.find((b) => b.id === v.selected);
  const ranges = useMemo(() => (box ? linesOf(box, p.namesText, blockSpans(p.namesText)) : []), [box, p.namesText]);
  const lit = useMemo(() => litLines(ranges, text, p.namesText), [ranges, text, p.namesText]);

  // The box the caret is in, unless the text is ahead of the drawing (FR-022).
  const atCaret = (among: Box[]) => {
    const caret = editor.current?.caret() ?? null;
    return caret === null || text !== p.namesText ? undefined : boxAt(among, text, caret, model?.actors);
  };
  const follow = () => {
    const id = atCaret(boxes);
    if (id !== undefined) v.change({ selected: id });
  };
  // A new drawing: the caret wins while the text has the focus, else the selected box is kept, under its new name too.
  const drawn = (now: Box[]) => {
    const id = atCaret(now);
    v.change({ selected: id !== undefined ? id : v.selected && renamed(boxes, now, v.selected) });
    setBoxes(now);
  };
  // The first line of a box that was just pressed, or of the selected one when the text comes back (FR-023).
  const [asked, setAsked] = useState(0);
  const first = lit[0];
  useEffect(() => {
    if (!textless && first) editor.current?.reveal(first);
    // Only when asked: typing moves the lines too, and must not scroll the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, textless]);

  return (
    <div className="model-page" data-text={textless ? "hidden" : "shown"} style={{ "--mp-text": `${percent}%` } as React.CSSProperties}>
      <section id="model" tabIndex={-1} aria-label="The model's text" className="mp-text" hidden={textless}>
        <div id={textId} className="mp-fill">
          <ModelPanel p={p} editor={editor} lit={lit} litName={box?.label.replace(/\(.*/, "")} onCaret={follow} drawn={typeof drawing === "object"} />
        </div>
      </section>
      {!textless && <Edge value={percent} onChange={(n) => saveSplit(String(n))} controls="model" />}
      <section aria-labelledby={`${textId}-title`} className="mp-drawing">
        <div className="mp-head">
          <h1 id={`${textId}-title`} className="text-sm font-semibold">
            Model
          </h1>
          <p className="mp-asks text-xs text-muted-foreground">What does it do?</p>
          <div className="mp-does">
            {p.on && <SideSwitch v={v} />}
            <Button variant="outline" size="sm" className="h-8 rounded-xl text-xs" onClick={() => onHide(!textless)}>
              {textless ? "Show text" : "Hide text"}
            </Button>
          </div>
        </div>
        {drawing === "waiting" && (
          <p role="status" className="mp-note text-sm text-muted-foreground">
            Loading the drawing.
          </p>
        )}
        {drawing === "failed" && (
          <div role="alert" className="mp-note text-sm" data-testid="drawing-failed">
            <p>The drawing did not load. The text works without it.</p>
            <Button size="sm" className="mt-2 rounded-xl" onClick={retry}>
              Try again
            </Button>
          </div>
        )}
        {typeof drawing === "object" && (
          <drawing.Board
            engine={drawing.engine}
            model={model}
            error={p.status.kind === "error" ? p.status.message : null}
            v={v}
            onDrawn={drawn}
            onPress={(id) => {
              v.change({ selected: id });
              setAsked((n) => n + 1);
            }}
          />
        )}
      </section>
    </div>
  );
}
