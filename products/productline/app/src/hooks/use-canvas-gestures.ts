import { useCallback, useEffect, useRef, type PointerEvent, type RefObject } from "react";
import type { Point } from "@/lib/archline";

const LIFT_MS = 350;
const TAP_SLOP = 8;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SLOP = 30;

interface Options {
  /** The element that scrolls. */
  containerRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  /** The drawing's size at 100%. */
  size: { w: number; h: number };
  minZoom: number;
  maxZoom: number;
  onZoom: (zoom: number) => void;
  onTapNode: (id: string) => void;
  /** A finger rested on a node long enough to pick it up. The caller moves it from here. */
  onLiftNode: (id: string, pointerId: number, at: Point) => void;
  onDoubleTap: (at: Point, zoom: number) => void;
}

type Gesture =
  | { kind: "press"; start: Point; node: string | null; timer?: number }
  | { kind: "pan"; pointerId: number; start: Point; scroll: Point; last: Point; at: number; v: Point }
  | { kind: "pinch"; distance: number; zoom: number; anchor: Point }
  | { kind: "lift" };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Touch for the diagram: one finger pans, two pinch, a tap selects, and a press that rests on a node picks it up.
 * A mouse pans from an empty spot, or from anywhere with the middle button or Space held.
 * The browser's own touch handling is off here, since it can't tell these apart. Zooming resizes the drawing directly
 * and reports the result when the gesture ends, so a large diagram isn't rendered again for every movement.
 */
export function useCanvasGestures(options: Options) {
  const { containerRef, svgRef, size, minZoom, maxZoom, onZoom, onTapNode, onLiftNode, onDoubleTap } = options;
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const glide = useRef(0);
  const lastTap = useRef<{ at: number; p: Point } | null>(null);
  const spaceHeld = useRef(false);

  // Drives the cursor. Set on the element so a large diagram isn't rendered again for it.
  const showPan = useCallback(() => {
    const state = gesture.current?.kind === "pan" ? "active" : spaceHeld.current ? "ready" : "none";
    containerRef.current?.setAttribute("data-pan", state);
  }, [containerRef]);

  useEffect(() => {
    // Whether focus was last moved with Tab. :focus-visible can't tell: any key press turns it on after a click.
    let tabbed = false;
    const onAnyPointerDown = () => {
      tabbed = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab") tabbed = true;
      if (e.key !== " ") return;
      if (!spaceHeld.current) {
        // Space still types, and presses buttons and selects nodes for anyone working from the keyboard.
        const typing = document.activeElement?.matches("input, textarea, select, [contenteditable]");
        if (e.repeat || tabbed || typing || !containerRef.current?.matches(":hover")) return;
        spaceHeld.current = true;
        showPan();
      }
      e.preventDefault();
      e.stopPropagation();
    };
    const release = () => {
      spaceHeld.current = false;
      showPan();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== " " || !spaceHeld.current) return;
      e.preventDefault();
      e.stopPropagation();
      release();
    };
    window.addEventListener("pointerdown", onAnyPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("pointerdown", onAnyPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", release);
    };
  }, [containerRef, showPan]);

  const zoomNow = () => svgRef.current!.width.baseVal.value / size.w;

  // Where a screen point falls on the drawing, as a fraction of its size.
  const anchorAt = (p: Point): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (p.x - r.left) / r.width, y: (p.y - r.top) / r.height };
  };

  // Resizes the drawing and scrolls so the anchor sits under the given screen point.
  const applyZoom = (next: number, anchor: Point, p: Point) => {
    const svg = svgRef.current!, el = containerRef.current!;
    const zoom = Math.min(maxZoom, Math.max(minZoom, next));
    svg.setAttribute("width", String(size.w * zoom));
    svg.setAttribute("height", String(size.h * zoom));
    const r = svg.getBoundingClientRect();
    el.scrollLeft += r.left + anchor.x * r.width - p.x;
    el.scrollTop += r.top + anchor.y * r.height - p.y;
    return zoom;
  };

  /** Zooms around a screen point, or the middle of the canvas. */
  const zoomTo = (next: number, at?: Point) => {
    cancelAnimationFrame(glide.current);
    const c = containerRef.current!.getBoundingClientRect();
    const p = at ?? { x: c.left + c.width / 2, y: c.top + c.height / 2 };
    onZoom(applyZoom(next, anchorAt(p), p));
  };

  useEffect(() => {
    const el = containerRef.current!;
    // Trackpad pinches arrive as ctrl+wheel. React's wheel listener is passive and couldn't stop the page zooming.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = Math.max(-25, Math.min(25, e.deltaY));
      zoomTo(zoomNow() * Math.exp(-delta * 0.01), { x: e.clientX, y: e.clientY });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const stop = () => {
    cancelAnimationFrame(glide.current);
    if (gesture.current?.kind === "press") clearTimeout(gesture.current.timer);
  };
  useEffect(() => stop, []);

  const startPan = (pointerId: number, p: Point) => {
    const el = containerRef.current!;
    gesture.current = {
      kind: "pan", pointerId, start: p, last: p, at: performance.now(), v: { x: 0, y: 0 },
      scroll: { x: el.scrollLeft, y: el.scrollTop },
    };
  };

  const startGlide = (v: Point) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = containerRef.current!;
    let { x, y } = v;
    let before = performance.now();
    const step = (now: number) => {
      const dt = Math.min(32, Math.max(0, now - before));
      before = now;
      el.scrollLeft -= x * dt;
      el.scrollTop -= y * dt;
      const slow = Math.exp(-dt / 250);
      x *= slow;
      y *= slow;
      if (Math.hypot(x, y) > 0.03) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };

  const onPointerDown = (e: PointerEvent) => {
    const under = (e.target as Element).closest("[data-node-id]")?.getAttribute("data-node-id") ?? null;
    const node = spaceHeld.current ? null : under;
    const p = { x: e.clientX, y: e.clientY };
    if (e.pointerType === "mouse") {
      if (e.button > 1 || (e.button === 0 && node) || pointers.current.size > 0) return;
      const el = containerRef.current!, r = el.getBoundingClientRect();
      if (p.x - r.left >= el.clientWidth || p.y - r.top >= el.clientHeight) return; // on a scrollbar
      stop();
      el.setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, p);
      startPan(e.pointerId, p);
      showPan();
      return;
    }
    if (e.pointerType === "pen" && node) return; // a pen is precise enough to drag nodes the way a mouse does
    stop();
    pointers.current.set(e.pointerId, p);
    if (gesture.current?.kind === "lift") return;

    if (pointers.current.size === 1) {
      const press: Gesture = { kind: "press", start: p, node };
      if (node) {
        press.timer = window.setTimeout(() => {
          gesture.current = { kind: "lift" };
          onLiftNode(node, e.pointerId, p);
        }, LIFT_MS);
      }
      gesture.current = press;
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: "pinch", distance: Math.max(1, distance(a, b)), zoom: zoomNow(), anchor: anchorAt(middle(a, b)) };
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, p);
    const g = gesture.current;
    if (g?.kind === "press" && distance(p, g.start) > TAP_SLOP) {
      clearTimeout(g.timer);
      startPan(e.pointerId, p);
    } else if (g?.kind === "pan" && g.pointerId === e.pointerId) {
      const el = containerRef.current!;
      el.scrollLeft = g.scroll.x - (p.x - g.start.x);
      el.scrollTop = g.scroll.y - (p.y - g.start.y);
      const now = performance.now();
      const dt = Math.max(1, now - g.at);
      g.v = { x: 0.6 * g.v.x + (0.4 * (p.x - g.last.x)) / dt, y: 0.6 * g.v.y + (0.4 * (p.y - g.last.y)) / dt };
      g.last = p;
      g.at = now;
    } else if (g?.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      applyZoom((g.zoom * distance(a, b)) / g.distance, g.anchor, middle(a, b));
    }
  };

  const endPointer = (e: PointerEvent, cancelled: boolean) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (g?.kind === "pinch") {
      onZoom(zoomNow());
      // Whichever finger is left carries on panning.
      const [rest] = pointers.current;
      if (rest) startPan(...rest);
      else gesture.current = null;
      return;
    }
    if (pointers.current.size > 0) return;
    stop();
    gesture.current = null;
    showPan();
    if (cancelled) return;
    if (g?.kind === "pan" && e.pointerType !== "mouse" && performance.now() - g.at < 60) startGlide(g.v);
    if (g?.kind !== "press") return;
    if (g.node) return onTapNode(g.node);
    const tap = { at: performance.now(), p: g.start };
    const before = lastTap.current;
    const double = before && tap.at - before.at < DOUBLE_TAP_MS && distance(before.p, tap.p) < DOUBLE_TAP_SLOP;
    lastTap.current = double ? null : tap;
    if (double) onDoubleTap(tap.p, zoomNow());
  };

  return {
    zoomTo,
    stopGlide: () => cancelAnimationFrame(glide.current),
    spaceHeld,
    handlers: {
      onPointerDown,
      // Stops the browser's middle-click autoscroll.
      onMouseDown: (e: React.MouseEvent) => {
        if (e.button === 1) e.preventDefault();
      },
      onPointerMove,
      onPointerUp: (e: PointerEvent) => endPointer(e, false),
      onPointerCancel: (e: PointerEvent) => endPointer(e, true),
      // A long press would otherwise open the browser's menu and end the gesture.
      onContextMenu: (e: React.MouseEvent) => {
        if (pointers.current.size > 0) e.preventDefault();
      },
    },
  };
}
