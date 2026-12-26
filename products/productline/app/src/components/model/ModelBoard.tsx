import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BoardCanvas } from "@/components/model/BoardCanvas";
import { useChoice, type ModelView } from "@/hooks/use-model-view";
import type { DrawingEngine } from "@/lib/eventline-app";
import type { Box } from "@/lib/model/board-lines";
import { diagramsOf, engineOptions, fileName, isEmpty, shownDiagram, type Diagram, type Drawable } from "@/lib/model/board-view";
import { limit, STEP, zoomWords, type Zoom } from "@/lib/model/board-zoom";

const tool = "h-8 shrink-0 rounded-xl text-xs";

/** One of the drawing's buttons; `on` makes it a toggle. */
function Tool({ on, label, children, onClick }: { on?: boolean; label?: string; children: string; onClick: () => void }) {
  return (
    <Button variant={on ? "default" : "outline"} size="sm" className={tool} aria-pressed={on} aria-label={label} onClick={onClick}>
      {children}
    </Button>
  );
}

function save(name: string, svg: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

interface Props {
  engine: DrawingEngine;
  /** The last model of this project that was read. */
  model: Drawable | null;
  /** The parser's first error, while the text is ahead of that model. */
  error: string | null;
  v: ModelView;
  onDrawn: (boxes: Box[]) => void;
  onPress: (id: string | null) => void;
}

/**
 * eventline's drawing of the model with its controls (spec 078 User Stories 1 and 3): which diagram, how large, what is drawn.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(M) per new model or choice, where M = its size: the engine's render; O(1) otherwise
 * - Cyclomatic Complexity (CC): 10 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e drawing.spec.ts and drawing-tools.spec.ts reach each branch; target >= 70%
 * - CRAP Score: 10.0 at full coverage; threshold <= 25
 * - Caching: the drawing, on the model and the choices
 */
export function ModelBoard({ engine, model, error, v, onDrawn, onPress }: Props) {
  const [loose, setLoose] = useChoice("looseEnds");
  const [light, setLight] = useChoice("lightBoard");
  const [scale, setScale] = useState(1);
  const kind = shownDiagram(v.diagram, model);
  const theme = light === "on" ? "light" : "dark";
  const drawing = useMemo(() => {
    if (!model || isEmpty(model)) return { svg: "" };
    try {
      return { svg: engine.render(model, kind, "svg", theme, engineOptions(loose === "on")) };
    } catch (e) {
      return { refused: (e as Error).message };
    }
  }, [engine, model, kind, theme, loose]);
  // The last drawing that worked stays when the engine refuses a model that was read.
  const [last, setLast] = useState("");
  if (drawing.svg !== undefined && drawing.svg !== last) setLast(drawing.svg);
  const svg = drawing.svg ?? last;
  // With nothing drawn there is no box to select. The canvas reports the rest.
  useEffect(() => {
    if (!svg) onDrawn([]);
    // Only when the drawing goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svg]);
  const behind = error ?? drawing.refused;
  const zoom = (to: Zoom) => v.change({ zoom: to });
  const fit = (mode: "fit" | "width" | "height") => ({ on: v.zoom === mode, onClick: () => zoom(v.zoom === mode ? 1 : mode) });

  return (
    <Tabs value={kind} onValueChange={(d) => v.change({ diagram: d as Diagram, selected: null })} className="mb">
      <div className="mb-bars">
        <div className="mb-bar">
          <TabsList className="mb-tabs h-8 rounded-xl" aria-label="Diagram, all derived from the model">
            {diagramsOf(model).map((d) => (
              <TabsTrigger key={d.kind} value={d.kind} disabled={!!d.reason} title={d.reason} className="text-xs">
                {d.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <div className="mb-bar" role="group" aria-label="How it is drawn">
          <Tool {...fit("fit")}>Fit</Tool>
          <Tool {...fit("width")}>Fit width</Tool>
          <Tool {...fit("height")}>Fit height</Tool>
          <Tool label="Zoom out" onClick={() => zoom(limit(scale / STEP))}>
            −
          </Tool>
          <Tool label="Zoom in" onClick={() => zoom(limit(scale * STEP))}>
            +
          </Tool>
          <span className="mb-zoom text-xs text-muted-foreground" data-testid="zoom">
            {zoomWords(v.zoom, scale)}
          </span>
          <Tool on={loose === "on"} onClick={() => setLoose(loose === "on" ? "off" : "on")}>
            Show loose ends
          </Tool>
          <Tool on={theme === "light"} onClick={() => setLight(theme === "light" ? "off" : "on")}>
            Light board
          </Tool>
          <Button variant="outline" size="sm" className={tool} disabled={!svg} onClick={() => save(fileName(kind), svg)}>
            Download SVG
          </Button>
        </div>
      </div>
      <div role="status" data-testid="board-status">
        {behind && (
          <p className="mb-behind text-sm">
            {svg ? "Behind: the drawing shows the last text that could be read. " : "Nothing is drawn yet. "}
            <span className="font-mono text-xs">{behind}</span>
          </p>
        )}
      </div>
      <TabsContent value={kind} tabIndex={-1} className="mb-panel mt-0">
        {svg ? (
          <BoardCanvas key={kind} svg={svg} light={theme === "light"} selected={v.selected} zoom={v.zoom} onZoom={zoom} onScale={setScale} onDrawn={onDrawn} onPress={onPress} />
        ) : (
          !behind && <p className="mp-note text-sm text-muted-foreground">Write a command and the board appears.</p>
        )}
      </TabsContent>
    </Tabs>
  );
}
