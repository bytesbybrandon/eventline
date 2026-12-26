import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BoardCanvas } from "@/components/model/BoardCanvas";
import { ContextBar } from "@/components/model/ContextBar";
import { ContextOverview } from "@/components/model/ContextOverview";
import { NamePanel } from "@/components/model/NamePanel";
import type { Places } from "@/components/model/use-places";
import type { Profile } from "@/lib/model/findings";
import { useChoice, type ModelView } from "@/hooks/use-model-view";
import { loadCompletion, type DrawingEngine, type NamesFrom } from "@/lib/eventline-app";
import type { Box } from "@/lib/model/board-lines";
import { diagramsOf, engineOptions, fileName, isEmpty, shownDiagram, type Diagram, type Drawable } from "@/lib/model/board-view";
import { limit, STEP, zoomWords, type Zoom } from "@/lib/model/board-zoom";
import { EVERYTHING, namesOf, OVERVIEW, type Shown } from "@/lib/model/contexts-view";

const tool = "h-8 shrink-0 rounded-xl text-xs";
const NO_LINKS = "eventline draws links only when everything is drawn. Choose Everything in the Context list first.";

/** One of the drawing's buttons; `on` makes it a toggle, and `off` says why it cannot be used now. */
function Tool({ on, off, label, children, onClick }: { on?: boolean; off?: string; label?: string; children: string; onClick: () => void }) {
  return (
    <Button variant={on ? "default" : "outline"} size="sm" className={tool} aria-pressed={on} aria-disabled={!!off || undefined} title={off} aria-label={label} onClick={onClick}>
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

interface ToolsProps {
  v: ModelView;
  kind: Diagram;
  /** One context is drawn. */
  narrowed: boolean;
  scale: number;
  svg: string;
  loose: boolean;
  onLoose: (on: boolean) => void;
  light: boolean;
  onLight: (on: boolean) => void;
  onTold: (words: string) => void;
}

/** How the drawing is shown and what is drawn in it (spec 078 User Stories 3 and 6). */
function Tools({ v, kind, narrowed, scale, svg, loose, onLoose, light, onLight, onTold }: ToolsProps) {
  const zoom = (to: Zoom) => v.change({ zoom: to });
  const fit = (mode: "fit" | "width" | "height") => ({ on: v.zoom === mode, onClick: () => zoom(v.zoom === mode ? 1 : mode) });
  return (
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
      <Tool on={loose} onClick={() => onLoose(!loose)}>
        Show loose ends
      </Tool>
      <Tool on={v.links} off={narrowed ? NO_LINKS : undefined} onClick={() => (narrowed ? onTold(NO_LINKS) : v.change({ links: !v.links }))}>
        Links
      </Tool>
      <Tool on={light} onClick={() => onLight(!light)}>
        Light drawing
      </Tool>
      <Button variant="outline" size="sm" className={tool} disabled={!svg} onClick={() => save(fileName(kind), svg)}>
        Download SVG
      </Button>
    </div>
  );
}

/** Why the drawing is behind the text, and what became of the last thing asked for. */
function Notices({ behind, drawn, told }: { behind?: string | null; drawn: boolean; told: string }) {
  return (
    <div role="status" data-testid="board-status">
      {behind && (
        <p className="mb-behind text-sm">
          {drawn ? "Behind: the drawing shows the last text that could be read. " : "Nothing is drawn yet. "}
          <span className="font-mono text-xs">{behind}</span>
        </p>
      )}
      {told && <p className="mb-told text-xs">{told}</p>}
    </div>
  );
}

interface Asked {
  engine: DrawingEngine;
  model: Drawable | null;
  kind: Diagram;
  theme: "light" | "dark";
  loose: boolean;
  shown: Shown;
  links: boolean;
  profile: Profile;
}

/** The engine's drawing of what is asked for: its SVG, why the engine refused, or what to say when there is none of it. */
function useRendered({ engine, model, kind, theme, loose, shown, links, profile }: Asked) {
  const drawing = useMemo((): { svg?: string; refused?: string; none?: string } => {
    if (!model || isEmpty(model) || shown === OVERVIEW) return { svg: "" };
    try {
      return { svg: engine.render(model, kind, "svg", theme, engineOptions(loose, shown, links, profile)) };
    } catch (e) {
      const { code, message } = e as { code?: string; message: string };
      return code === "NO_FLOWS" ? { svg: "", none: message } : { refused: message };
    }
  }, [engine, model, kind, theme, loose, shown, links, profile]);
  // The last drawing that worked stays when the engine refuses a model that was read.
  const [last, setLast] = useState("");
  if (drawing.svg !== undefined && drawing.svg !== last) setLast(drawing.svg);
  const svg = drawing.svg ?? last;
  return { svg, refused: drawing.refused, none: drawing.none };
}

interface Props {
  engine: DrawingEngine;
  /** The last model of this project that was read. */
  model: Drawable | null;
  /** The parser's first error, while the text is ahead of that model. */
  error: string | null;
  v: ModelView;
  places: Places;
  /** The messages of the findings on each box that has some. */
  badges: Map<string, string[]>;
  /** The first line of the selected box. */
  line?: number;
  onOpen: (context: Shown) => void;
  onFind: (name: string) => void;
  onDrawn: (boxes: Box[]) => void;
  onPress: (id: string | null) => void;
}

/**
 * eventline's drawing of the model with its controls (spec 078 User Stories 1, 3, 5 and 6): which diagram and context, how large, what is drawn.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(M) per new model or choice, where M = its size: the engine's render; O(1) otherwise
 * - Cyclomatic Complexity (CC): 13 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e drawing.spec.ts, drawing-tools.spec.ts and contexts.spec.ts reach each branch; target >= 70%
 * - CRAP Score: 13.0 at full coverage; threshold <= 25
 * - Caching: the drawing, on the model and the choices
 */
export function ModelBoard({ engine, model, error, v, places, badges, line, onOpen, onFind, onDrawn, onPress }: Props) {
  const { rows, shown } = places;
  const [loose, setLoose] = useChoice("looseEnds");
  const [light, setLight] = useChoice("lightBoard");
  const [scale, setScale] = useState(1);
  const kind = shownDiagram(v.diagram, model);
  const theme = light === "on" ? "light" : "dark";
  const { svg, refused, none } = useRendered({ engine, model, kind, theme, loose: loose === "on", shown, links: v.links, profile: v.profile });
  // Search reads names with completion's own reader. Where that file did not load, the drawing still works, and focus on it asks again.
  const [namesFrom, setNamesFrom] = useState<NamesFrom>(() => () => []);
  const askNames = () => void loadCompletion().then((c) => setNamesFrom(() => c.namesFrom), () => {});
  useEffect(askNames, []);
  const names = useMemo(() => (model ? namesOf(model, namesFrom(model)) : []), [model, namesFrom]);
  // With nothing drawn there is no box to select. The canvas reports the rest.
  useEffect(() => {
    if (!svg) onDrawn([]);
    // Only when the drawing goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svg]);
  const behind = error ?? refused;
  const overview = shown === OVERVIEW;
  const drawnAt = `${kind} ${shown}`;

  return (
    // Over the overview no diagram is chosen, so each of them can be: of everything.
    <Tabs
      value={overview ? "" : kind}
      activationMode={overview ? "manual" : "automatic"} // or Tab alone would leave the overview
      onValueChange={(d) => {
        if (overview) onOpen(EVERYTHING);
        v.change({ diagram: d as Diagram, selected: null });
      }}
      className="mb"
      onFocus={askNames}
    >
      <ContextBar rows={rows} shown={shown} names={names} onOpen={onOpen} onFind={onFind} onTold={places.setTold} />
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
        {!overview && (
          <Tools
            v={v}
            kind={kind}
            narrowed={!!shown}
            scale={scale}
            svg={svg}
            loose={loose === "on"}
            onLoose={(on) => setLoose(on ? "on" : "off")}
            light={theme === "light"}
            onLight={(on) => setLight(on ? "on" : "off")}
            onTold={places.setTold}
          />
        )}
      </div>
      <Notices behind={behind} drawn={overview || !!svg} told={places.told} />
      {overview ? (
        <ContextOverview
          rows={rows}
          onOpen={(name) => {
            onOpen(name);
            document.querySelector<HTMLElement>("[data-testid=context]")?.focus(); // the card goes away
          }}
        />
      ) : (
        <TabsContent value={kind} tabIndex={-1} className="mb-panel mt-0">
          {svg ? (
            <BoardCanvas
              key={drawnAt}
              svg={svg}
              light={theme === "light"}
              selected={v.selected}
              zoom={v.zoom}
              onZoom={(to) => v.change({ zoom: to })}
              onScale={setScale}
              onDrawn={onDrawn}
              onPress={onPress}
              onLink={places.follow}
              badges={badges}
            />
          ) : (
            !behind && <p className="mp-note text-sm text-muted-foreground">{none ?? "The drawing appears here."}</p>
          )}
        </TabsContent>
      )}
      {(svg || overview) && <NamePanel model={model} box={places.boxes.find((b) => b.id === v.selected)} line={line} open={v.unfolded} onFold={(open) => v.change({ unfolded: open })} />}
    </Tabs>
  );
}
