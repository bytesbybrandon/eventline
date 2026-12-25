import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { ChevronDown, Map as MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Point, View } from "@/lib/archline";
import { NODE_H, NODE_W, type Rect } from "@/lib/layout";
import { cn } from "@/lib/utils";

const MAX_W = 180;
const MAX_H = 110;

interface Props {
  /** False when the whole diagram is already on screen, or there's no room for a map. */
  visible: boolean;
  nodes: View["nodes"];
  positions: Map<string, Point>;
  edges: { id: string; d: string }[];
  box: Rect;
  containerRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  nodeClass: (id: string) => string | false;
  /** Called before the map moves the canvas, to stop any movement still under way. */
  onNavigate: () => void;
}

export function Minimap({ visible, nodes, positions, edges, box, containerRef, svgRef, nodeClass, onNavigate }: Props) {
  const [open, setOpen] = useState(true);
  const mapRef = useRef<SVGSVGElement>(null);
  const frameRef = useRef<SVGRectElement>(null);
  // While dragging: where the pointer holds the frame, measured from the frame's centre.
  const grip = useRef<Point | null>(null);
  const shown = visible && open;

  // The part of the drawing on screen, in the drawing's own coordinates. Read from the page, since
  // panning and pinching change it without a render.
  const viewport = useCallback(() => {
    const el = containerRef.current!;
    const c = el.getBoundingClientRect(), s = svgRef.current!.getBoundingClientRect();
    const scale = s.width / box.w;
    return {
      x: box.x + (c.left - s.left) / scale,
      y: box.y + (c.top - s.top) / scale,
      w: el.clientWidth / scale,
      h: el.clientHeight / scale,
      scale,
    };
  }, [containerRef, svgRef, box]);

  useLayoutEffect(() => {
    if (!shown) return;
    const el = containerRef.current!;
    const sync = () => {
      const v = viewport();
      const x = Math.max(box.x, v.x), y = Math.max(box.y, v.y);
      const frame = frameRef.current!;
      frame.setAttribute("x", String(x));
      frame.setAttribute("y", String(y));
      frame.setAttribute("width", String(Math.max(0, Math.min(box.x + box.w, v.x + v.w) - x)));
      frame.setAttribute("height", String(Math.max(0, Math.min(box.y + box.h, v.y + v.h) - y)));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    ro.observe(svgRef.current!);
    el.addEventListener("scroll", sync, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", sync);
    };
  }, [shown, box, containerRef, svgRef, viewport]);

  if (!visible) return null;

  if (!open) {
    return (
      <Button
        variant="outline"
        size="icon"
        className="h-9 w-9 rounded-xl bg-card/95 shadow-sm [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
        onClick={() => setOpen(true)}
        aria-label="Show minimap"
        title="Show minimap"
      >
        <MapIcon className="h-4 w-4" />
      </Button>
    );
  }

  const pointAt = (e: PointerEvent): Point => {
    const r = mapRef.current!.getBoundingClientRect();
    return {
      x: box.x + ((e.clientX - r.left) / r.width) * box.w,
      y: box.y + ((e.clientY - r.top) / r.height) * box.h,
    };
  };

  const moveTo = (p: Point) => {
    const el = containerRef.current!, v = viewport();
    el.scrollLeft += (p.x - grip.current!.x - v.w / 2 - v.x) * v.scale;
    el.scrollTop += (p.y - grip.current!.y - v.h / 2 - v.y) * v.scale;
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    onNavigate();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pointAt(e), v = viewport();
    const inside = p.x >= v.x && p.x <= v.x + v.w && p.y >= v.y && p.y <= v.y + v.h;
    // Inside the frame, pick it up where it is. Elsewhere, bring it to the pointer first.
    grip.current = inside ? { x: p.x - v.x - v.w / 2, y: p.y - v.y - v.h / 2 } : { x: 0, y: 0 };
    if (!inside) moveTo(p);
  };

  const release = () => {
    grip.current = null;
  };

  const k = Math.min(MAX_W / box.w, MAX_H / box.h);
  return (
    <div className="rounded-2xl border bg-card/95 p-1.5 shadow-lg shadow-primary/5 backdrop-blur" data-testid="minimap">
      <div className="flex items-center justify-between gap-3 pb-1 pl-1.5">
        <span className="text-2xs font-semibold">Minimap</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 rounded-lg [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-9"
          onClick={() => setOpen(false)}
          aria-label="Hide minimap"
          title="Hide minimap"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </Button>
      </div>
      <svg
        ref={mapRef}
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        width={box.w * k}
        height={box.h * k}
        className="al-map mx-auto block touch-none select-none rounded-lg"
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={(e) => grip.current && moveTo(pointAt(e))}
        onPointerUp={release}
        onPointerCancel={release}
        data-testid="minimap-drawing"
      >
        {edges.map((e) => (
          <path key={e.id} d={e.d} className="al-map-edge" />
        ))}
        {nodes.map((n) => {
          const p = positions.get(n.id)!;
          return (
            <rect
              key={n.id}
              x={p.x}
              y={p.y}
              width={NODE_W}
              height={NODE_H}
              rx={12}
              className={cn("al-map-node", `al-kind-${n.kind}`, nodeClass(n.id))}
            />
          );
        })}
        <rect ref={frameRef} className="al-map-frame" data-testid="minimap-frame" />
      </svg>
    </div>
  );
}
