import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { KIND_LABELS, type Point, type View } from "@/lib/archline";
import { GRID, NODE_H, NODE_W, bounds, layoutNodes, routeEdges, snapPoint, wrapLabel, type Rect } from "@/lib/layout";
import { dotsBetween, partOf, type Traffic } from "@/lib/traffic";
import { useCanvasGestures } from "@/hooks/use-canvas-gestures";
import { kindIcon } from "./KindIcon";
import { Minimap } from "./Minimap";
import { cn } from "@/lib/utils";

interface Props {
  view: View;
  positions: Record<string, Point>;
  selectedNodeId: string | null;
  tracedIds: Set<string>;
  addedIds: Set<string>;
  snap: boolean;
  /** Shown as dots moving along the lines; null keeps the diagram still. */
  traffic: Traffic | null;
  fitSignal: number;
  controls?: ReactNode;
  onSelectNode: (id: string) => void;
  onMoveNode: (id: string, p: Point) => void;
}

interface DragState {
  id: string;
  pointerId: number;
  startSvg: Point;
  origin: Point;
  pos: Point;
  moved: boolean;
  box: Rect;
}

const MIN_ZOOM = 0.3;
// Characters of a node's bottom line that fit beside its ◆ count.
const KIND_MAX = 21;
const MAX_ZOOM = 2;
const FIT_MIN_ZOOM = 0.6;
// On a smaller canvas a minimap would cover more than it helps.
const MAP_MIN_CANVAS = { w: 480, h: 320 };

export function DiagramCanvas({
  view,
  positions,
  selectedNodeId,
  tracedIds,
  addedIds,
  snap,
  traffic,
  fitSignal,
  controls,
  onSelectNode,
  onMoveNode,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  // "fit" stays legible and may scroll; "whole" always shows everything.
  const [zoom, setZoom] = useState<number | "fit" | "whole">("fit");
  const [container, setContainer] = useState({ w: 800, h: 600 });
  const [entering, setEntering] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setEntering(false), 1200);
    return () => clearTimeout(t);
  }, []);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setContainer({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setZoom("fit");
    containerRef.current?.scrollTo({ left: 0, top: 0 });
  }, [fitSignal]);

  const autoPos = useMemo(() => layoutNodes(view.nodes, positions), [view.nodes, positions]);
  const pos = useMemo(() => {
    if (!drag) return autoPos;
    const m = new Map(autoPos);
    m.set(drag.id, drag.pos);
    return m;
  }, [autoPos, drag]);
  const liveBox = useMemo(() => bounds(autoPos), [autoPos]);
  const box = drag?.box ?? liveBox; // keep the frame still while dragging
  const routed = useMemo(() => routeEdges(view.edges, pos), [view.edges, pos]);
  const partAt = useMemo(() => new Map(view.nodes.map((n) => [n.id, partOf(n)])), [view.nodes]);

  // A new diagram never opens below a legible size; past that the canvas scrolls.
  const wholeZoom = Math.max(0.05, Math.min(1.25, (container.w - 16) / box.w, (container.h - 16) / box.h));
  const scale = zoom === "fit" ? Math.max(FIT_MIN_ZOOM, wholeZoom) : zoom === "whole" ? wholeZoom : zoom;
  // The spare pixel absorbs rounding when the diagram fits exactly.
  const canPan = box.w * scale + 16 > container.w + 1 || box.h * scale + 16 > container.h + 1;

  const highlightActive = tracedIds.size > 0 || addedIds.size > 0;
  const isLit = (id: string) => tracedIds.has(id) || addedIds.has(id) || id === selectedNodeId;

  const toSvg = (clientX: number, clientY: number): Point => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: clientX, y: clientY };
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  const startDrag = (id: string, pointerId: number, at: Point) => {
    const origin = pos.get(id)!;
    setDrag({ id, pointerId, startSvg: toSvg(at.x, at.y), origin, pos: origin, moved: false, box: liveBox });
  };

  const { zoomTo, stopGlide, spaceHeld, handlers } = useCanvasGestures({
    containerRef,
    svgRef,
    size: box,
    minZoom: Math.min(MIN_ZOOM, wholeZoom),
    maxZoom: MAX_ZOOM,
    onZoom: setZoom,
    onTapNode: onSelectNode,
    onLiftNode: startDrag,
    onDoubleTap: (at, current) => (current < 0.95 ? zoomTo(1, at) : setZoom("whole")),
  });

  const onPointerDown = (e: React.PointerEvent<SVGGElement>, id: string) => {
    // A finger may be about to pan or pinch, so useCanvasGestures decides. Space means pan, even from a node.
    if (e.button !== 0 || e.pointerType === "touch" || spaceHeld.current) return;
    e.preventDefault();
    (e.currentTarget as SVGGElement).focus({ preventScroll: true });
    svgRef.current?.setPointerCapture(e.pointerId);
    startDrag(id, e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const p = toSvg(e.clientX, e.clientY);
    const dx = p.x - drag.startSvg.x, dy = p.y - drag.startSvg.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    const raw = { x: drag.origin.x + dx, y: drag.origin.y + dy };
    setDrag({ ...drag, moved: true, pos: snap ? snapPoint(raw) : { x: Math.round(raw.x), y: Math.round(raw.y) } });
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>, cancelled = false) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!cancelled) {
      if (drag.moved) onMoveNode(drag.id, drag.pos);
      else onSelectNode(drag.id);
    }
    setDrag(null);
  };

  const onNodeKey = (e: React.KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectNode(id);
      return;
    }
    const step = (e.shiftKey ? 5 : 1) * GRID;
    const delta: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    const p = pos.get(id)!;
    const next = { x: p.x + d.x, y: p.y + d.y };
    onMoveNode(id, snap ? snapPoint(next) : next);
  };

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className={cn(
          "al-paper absolute inset-0 touch-none select-none overflow-auto [-webkit-touch-callout:none]",
          canPan && "can-pan",
        )}
        data-testid="diagram-scroll"
        {...handlers}
      >
        {/* m-auto, not justify/items-center: centred when it fits, scrollable from the top-left edge when it doesn't. */}
        <div className="flex min-h-full min-w-full p-2">
          <svg
            ref={svgRef}
            role="group"
            aria-label={`Architecture diagram with ${view.nodes.length} components. Select a node and use arrow keys to move it. The Trace panel lists the same nodes as text.`}
            viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
            width={box.w * scale}
            height={box.h * scale}
            className="m-auto shrink-0 touch-none select-none overflow-visible"
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endDrag(e)}
            onPointerCancel={(e) => endDrag(e, true)}
            data-testid="diagram"
          >
            <defs>
              <pattern id="al-grid-minor" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
                <path d={`M${GRID},0 L0,0 0,${GRID}`} className="al-grid-minor" />
              </pattern>
              <pattern id="al-grid-major" width={GRID * 5} height={GRID * 5} patternUnits="userSpaceOnUse">
                <rect width={GRID * 5} height={GRID * 5} fill="url(#al-grid-minor)" />
                <path d={`M${GRID * 5},0 L0,0 0,${GRID * 5}`} className="al-grid-major" />
              </pattern>
              <marker id="al-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" className="al-arrow" />
              </marker>
            </defs>
            <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="url(#al-grid-major)" aria-hidden="true" />

            <g aria-hidden="true">
              {routed.map(({ edge, d }) => {
                const dimmed = highlightActive && !(isLit(edge.from) && isLit(edge.to));
                const active = selectedNodeId !== null && (edge.from === selectedNodeId || edge.to === selectedNodeId);
                const dots = traffic ? dotsBetween(partAt.get(edge.from)!, partAt.get(edge.to)!, edge.pull, traffic) : 0;
                return (
                  <g
                    key={edge.id}
                    className={cn("al-edge", edge.pull && "is-pull", dimmed && "is-dimmed", active && "is-active")}
                    data-pull={edge.pull ? "true" : undefined}
                  >
                    <path d={d} className="al-edge-hit">
                      <title>{[`${edge.label} (${edge.pull ? "pulled by the receiver" : "pushed by the sender"})`, ...(edge.guards ?? [])].join("\n")}</title>
                    </path>
                    <path d={d} className="al-edge-line" markerEnd="url(#al-arrow)" />
                    {Array.from({ length: dots }, (_, i) => (
                      <circle key={`${dots}-${i}`} r={3} className="al-edge-dot" data-testid="traffic-dot">
                        <animateMotion path={d} dur="2.4s" begin={`${(-2.4 * i) / dots}s`} repeatCount="indefinite" />
                      </circle>
                    ))}
                  </g>
                );
              })}
            </g>

            {view.nodes.map((n, i) => {
              const p = pos.get(n.id)!;
              const Icon = kindIcon(n.kind);
              const lines = wrapLabel(n.label);
              const selected = n.id === selectedNodeId;
              const traced = tracedIds.has(n.id);
              const added = addedIds.has(n.id);
              const dimmed = highlightActive && !traced && !added && !selected;
              const refs = n.sourceRefs.length;
              const kind = n.detail ?? KIND_LABELS[n.kind] ?? n.kind;
              return (
                <g
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  aria-label={`${n.label}, ${kind}${refs ? `, stands for ${refs} eventline name${refs > 1 ? "s" : ""}` : ""}`}
                  data-testid={`diagram-node-${n.id}`}
                  data-node-id={n.id}
                  className={cn(
                    "al-node",
                    `al-kind-${n.kind}`,
                    selected && "is-selected",
                    traced && "is-traced",
                    added && "is-added",
                    dimmed && "is-dimmed",
                    drag?.id === n.id && "is-dragging",
                    entering && "al-enter",
                  )}
                  style={entering ? { animationDelay: `${Math.min(i, 14) * 45}ms` } : undefined}
                  onPointerDown={(e) => onPointerDown(e, n.id)}
                  onKeyDown={(e) => onNodeKey(e, n.id)}
                >
                  <title>{`${n.label} (${kind})`}</title>
                  <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={12} className="al-node-box" />
                  <rect x={p.x + 1} y={p.y + 10} width={4} height={NODE_H - 20} rx={2} className="al-node-stripe" />
                  <Icon x={p.x + NODE_W - 28} y={p.y + 10} width={16} height={16} strokeWidth={1.75} />
                  {lines.map((line, li) => (
                    <text
                      key={li}
                      x={p.x + 16}
                      y={p.y + (lines.length === 1 ? 28 : 22) + li * 15}
                      className="al-node-label"
                    >
                      {line}
                    </text>
                  ))}
                  <text x={p.x + 16} y={p.y + NODE_H - 11} className="al-node-kind">
                    {kind.length > KIND_MAX ? `${kind.slice(0, KIND_MAX - 1)}…` : kind}
                  </text>
                  {refs > 0 && (
                    <text x={p.x + NODE_W - 12} y={p.y + NODE_H - 11} textAnchor="end" className="al-node-refs">
                      ◆{refs}
                    </text>
                  )}
                </g>
              );
            })}

            <g aria-hidden="true">
              {routed.map(({ edge, label }) => {
                if (!label) return null;
                const dimmed = highlightActive && !(isLit(edge.from) && isLit(edge.to));
                return (
                  <g key={edge.id} className={cn("al-edge al-edge-label", dimmed && "is-dimmed")}>
                    <rect x={label.rect.x} y={label.rect.y} width={label.rect.w} height={label.rect.h} rx={8} />
                    <text x={label.rect.x + label.rect.w / 2} y={label.rect.y + 11.5} textAnchor="middle">
                      {label.text}
                    </text>
                    {label.text !== label.full && <title>{label.full}</title>}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </div>

      <EdgeLegend />

      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-3">
        <div className="pointer-events-auto self-end">
          <Minimap
            visible={canPan && container.w >= MAP_MIN_CANVAS.w && container.h >= MAP_MIN_CANVAS.h}
            nodes={view.nodes}
            positions={pos}
            edges={routed.map(({ edge, d }) => ({ id: edge.id, d }))}
            box={box}
            containerRef={containerRef}
            svgRef={svgRef}
            nodeClass={(id) =>
              id === selectedNodeId ? "is-selected"
              : tracedIds.has(id) ? "is-traced"
              : addedIds.has(id) ? "is-added"
              : highlightActive && "is-dimmed"
            }
            onNavigate={stopGlide}
          />
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-2xl border bg-card/95 p-1.5 shadow-lg shadow-primary/5 backdrop-blur">
          <ZoomButton label="Zoom out" onClick={() => zoomTo(scale - 0.15)}>
            <Minus className="h-4 w-4" />
          </ZoomButton>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 min-w-[4.5rem] rounded-xl font-mono text-xs [@media(pointer:coarse)]:h-11"
            onClick={() => setZoom("whole")}
            aria-label={`Fit diagram to screen, now ${Math.round(scale * 100)}%`}
          >
            <Maximize className="mr-1 h-3.5 w-3.5" />
            {Math.round(scale * 100)}%
          </Button>
          <ZoomButton label="Zoom in" onClick={() => zoomTo(scale + 0.15)}>
            <Plus className="h-4 w-4" />
          </ZoomButton>
          {controls && <div className="mx-1 h-6 w-px bg-border" aria-hidden="true" />}
          {controls}
        </div>
      </div>
    </div>
  );
}

// Arrows follow the data; the line says who starts the move.
function EdgeLegend() {
  const sample = (pull: boolean) => (
    <svg width="34" height="10" aria-hidden="true" className={cn("al-edge shrink-0", pull && "is-pull")}>
      <path d="M1,5 L27,5" className="al-edge-line" />
      <path d="M25,1 L33,5 L25,9 z" className="al-arrow" />
    </svg>
  );
  return (
    <div
      className="pointer-events-none absolute right-3 top-3 rounded-xl border bg-card/95 px-3 py-2 text-2xs text-muted-foreground shadow-sm backdrop-blur"
      data-testid="edge-legend"
    >
      <p className="mb-1 font-semibold text-foreground">Arrows follow the data</p>
      <p className="flex items-center gap-2">{sample(false)} pushed by the sender</p>
      <p className="flex items-center gap-2">{sample(true)} pulled by the receiver</p>
    </div>
  );
}

function ZoomButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-xl [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
          onClick={onClick}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
