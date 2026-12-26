import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Box, Range } from "@/lib/model/board-lines";
import { lineage, traceWords, type Arrow } from "@/lib/model/board-trace";
import { linkedBox, safeHref, type Diagram } from "@/lib/model/board-view";
import { limit, scaleFor, STEP, wheelAxis, type Zoom } from "@/lib/model/board-zoom";
import "./board.css";

const IDLE = "Point at a box to trace its lineage. Press it to find its lines.";
const KEYS = "Drawing. Ctrl and scroll zoom, plus and minus zoom, zero fits width, 9 fits height, arrow keys scroll.";
// A wheel's turns closer together than this are one gesture, which keeps to one axis.
const GESTURE_MS = 150;
const DRAG_PX = 3;
const FLASH_MS = 1400;

const boxOf = (t: EventTarget) => (t as Element).closest<SVGGElement>(".nd");
const idOf = (el: SVGGElement) => el.dataset.of ?? el.dataset.id!;

/** What the page reads of a drawing; `boxes` holds originals only, so a repeat acts as the box it repeats. */
interface Drawn {
  svg: SVGSVGElement;
  els: SVGGElement[];
  boxes: Map<string, Box>;
  arrows: (Arrow & { el: Element })[];
  /** The link of a box, by the box's id in the SVG. */
  links: Map<string, Element>;
}

const rangesOf = (lines = ""): Range[] => lines.split(",").filter(Boolean).map((r) => r.split("-").map(Number) as Range);

/** A box as a button, named by what it is and the words on it. */
function asButton(el: SVGGElement) {
  const texts = [...el.querySelectorAll("text")];
  for (const t of texts.slice(1)) t.before(" "); // without it a screen reader joins the last word and the next first one
  const words = texts.map((t) => t.textContent).join(" ");
  el.setAttribute("tabindex", "0");
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", `${el.dataset.of ? "repeat of " : ""}${el.dataset.kind} ${words}. Press Enter to find its lines in the editor.`);
}

/**
 * The links of the boxes (spec 078 User Story 6). The engine puts each inside its box, twice: around it and as a badge.
 * A box is a button here, which cannot hold a link, so the badge goes beside it and pressing the box presses the badge.
 */
function takeLinks(svg: SVGSVGElement) {
  const links = new Map<string, Element>();
  for (const a of svg.querySelectorAll("a")) {
    const box = boxOf(a);
    const href = a.getAttribute("href") ?? "";
    a.removeAttribute("xlink:href"); // the older spelling, which would escape the check
    if (!a.classList.contains("lnk-badge")) a.replaceWith(...[...a.childNodes].filter((n) => n.nodeName !== "title"));
    else if (!box || !safeHref(href)) a.remove();
    else {
      box.after(a);
      links.set(box.dataset.id!, a);
      a.setAttribute("aria-label", a.querySelector("title")?.textContent ?? "Open");
      if (linkedBox(href)) continue;
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    }
  }
  return links;
}

/**
 * The engine's SVG as a document of its own, never as page HTML (spec 078 FR-015), with its ids made this drawing's own.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(E) where E = elements of the drawing
 * - Cyclomatic Complexity (CC): 3, and 9 in takeLinks, measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e drawing.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 9.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function read(text: string, seq: number): Drawn {
  const own = text.replace(/(id="|url\(#)(arr|t|d)([")])/g, `$1b${seq}-$2$3`).replace('aria-labelledby="t d"', `aria-labelledby="b${seq}-t b${seq}-d"`);
  const svg = document.importNode(new DOMParser().parseFromString(own, "image/svg+xml").documentElement, true) as unknown as SVGSVGElement;
  svg.setAttribute("role", "group"); // an image cannot hold buttons
  const links = takeLinks(svg);
  const els = [...svg.querySelectorAll<SVGGElement>(".nd")];
  const boxes = new Map<string, Box>();
  const repeats = new Map<string, string>();
  for (const el of els) {
    asButton(el);
    const { id, kind, label, lines, of } = el.dataset as Record<string, string>;
    if (of) repeats.set(id, of);
    else boxes.set(id, { id, kind, label, lines: rangesOf(lines) });
  }
  const arrows = [...svg.querySelectorAll<SVGGElement>(".ed")].map((el) => {
    const { from, to } = el.dataset as Record<string, string>;
    return { el, from: repeats.get(from) ?? from, to: repeats.get(to) ?? to };
  });
  return { svg, els, boxes, arrows, links };
}
let seq = 0;

/** Puts the number of its findings on a box, with their messages, as eventline's playground does (spec 078 User Story 7). */
function addBadge(el: SVGGElement, messages: string[]) {
  const part = (name: string, attributes: Record<string, string | number>, words = "") => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
    e.textContent = words;
    return e;
  };
  const { x, y } = (el.firstElementChild as SVGGraphicsElement).getBBox();
  const g = part("g", { class: "found-badge" });
  const [label, count] = [el.getAttribute("aria-label")!, messages.length > 9 ? "9+" : String(messages.length)];
  g.append(" ", part("title", {}, messages.join("\n")), part("circle", { cx: x + 2, cy: y + 2, r: 8 }), part("text", { x: x + 2, y: y + 5.5 }, count));
  el.append(g);
  // The number is on the box, so it is in its name, after the words before it.
  el.setAttribute("aria-label", label.replace(". Press Enter", ` ${count} ${messages.length === 1 ? "finding" : "findings"}. Press Enter`));
  el.setAttribute("aria-description", messages.join(". "));
  return () => {
    g.remove();
    el.setAttribute("aria-label", label);
    el.removeAttribute("aria-description");
  };
}

interface Props {
  svg: string;
  light: boolean;
  selected: string | null;
  zoom: Zoom;
  onZoom: (zoom: Zoom) => void;
  onScale: (scale: number) => void;
  onDrawn: (boxes: Box[]) => void;
  onPress: (id: string | null) => void;
  /** A link to a box of another diagram was followed. */
  onLink: (diagram: Diagram, node: string | null) => void;
  /** The messages of the findings on each box that has some, by its id. */
  badges: Map<string, string[]>;
}

/**
 * The drawing on the page (spec 078 FR-013, FR-014, FR-021): tracing, selection, size, drag and keys.
 * React owns the pane; the SVG inside it is the engine's, so effects put it there and set classes on it.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(E) per drawing, hover or selection, where E = its elements; O(1) per zoom step
 * - Cyclomatic Complexity (CC): each inner function on its own: the reveal 9, the wheel, the keys and the press 8, the rest at most 8; measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e drawing-lines.spec.ts, drawing-tools.spec.ts and links.spec.ts reach each branch; target >= 70%
 * - CRAP Score: at most 9.0 at full coverage; threshold <= 25
 * - Caching: the drawing read, on its text
 */
export function BoardCanvas(props: Props) {
  const { svg: text, light, selected, zoom, onZoom } = props;
  const pane = useRef<HTMLDivElement>(null);
  const drawn = useMemo(() => read(text, ++seq), [text]);
  const [over, setOver] = useState<{ id: string; repeat: boolean } | null>(null);
  const size = drawn.svg.viewBox.baseVal;
  const scale = useRef(0);
  const point = useRef<{ x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const suppress = useRef(false);
  const byPress = useRef(false);
  const gesture = useRef<{ at: number; axis: "x" | "y" | null }>({ at: 0, axis: null });
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  // A chosen size does not ask for the pane's, which would lay the page out.
  const scaleNow = () => (typeof zoom === "number" ? zoom : scaleFor(zoom, { w: size.width, h: size.height }, { w: pane.current!.offsetWidth, h: pane.current!.offsetHeight }));
  const resize = () => {
    const next = scaleNow();
    drawn.svg.style.width = `${size.width * next}px`;
    drawn.svg.style.height = `${size.height * next}px`;
    scale.current = next;
    latest.current.onScale(next);
  };

  const id = over && drawn.boxes.has(over.id) ? over.id : selected;
  const traced = id ? drawn.boxes.get(id) : undefined;
  // Before the drawing is on the page, so its boxes start as they are and do not all fade at each redraw.
  useLayoutEffect(() => {
    const lit = traced && lineage(traced.id, drawn.arrows);
    drawn.svg.classList.toggle("is-tracing", !!lit);
    for (const el of drawn.els) {
      el.classList.toggle("is-on", !!lit?.boxes.has(idOf(el)));
      el.classList.toggle("is-sel", idOf(el) === selected);
      el.setAttribute("aria-pressed", String(idOf(el) === selected));
      drawn.links.get(el.dataset.id!)?.classList.toggle("is-on", !!lit?.boxes.has(idOf(el)));
    }
    for (const a of drawn.arrows) a.el.classList.toggle("is-on", !!lit?.arrows.has(a));
  }, [traced, selected, drawn]);

  // A new drawing takes the old one's place at its size, so the scroll stays; so does the focus on a box.
  useLayoutEffect(() => {
    const el = pane.current!;
    const focused = el.contains(document.activeElement) ? boxOf(document.activeElement!)?.dataset.id : undefined;
    resize();
    el.replaceChildren(drawn.svg);
    if (focused) (drawn.els.find((n) => n.dataset.id === focused) ?? el).focus({ preventScroll: true });
    latest.current.onDrawn([...drawn.boxes.values()]);
    // The first frame that shows it (SC-001).
    const f = requestAnimationFrame(() => performance.mark("pl:board"));
    return () => cancelAnimationFrame(f);
    // The size has its own effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn]);

  // The findings come after the drawing, and again when the checks change.
  const { badges } = props;
  useLayoutEffect(() => {
    const undo = drawn.els.filter((el) => badges.has(idOf(el))).map((el) => addBadge(el, badges.get(idOf(el))!));
    return () => undo.forEach((u) => u());
  }, [drawn, badges]);

  // A new size keeps the point under the pointer, or the middle of the pane, where it is.
  useLayoutEffect(() => {
    const el = pane.current!;
    const was = scale.current;
    const to = point.current;
    point.current = null;
    if (was !== scaleNow()) {
      const r = el.getBoundingClientRect();
      const at = to ?? { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const before = drawn.svg.getBoundingClientRect();
      resize();
      const after = drawn.svg.getBoundingClientRect();
      const grown = scale.current / was;
      el.scrollLeft += after.left + (at.x - before.left) * grown - at.x;
      el.scrollTop += after.top + (at.y - before.top) * grown - at.y;
    }
    const watch = new ResizeObserver(resize);
    watch.observe(el);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, drawn]);

  // The selected box comes into view, unless the reader just pressed it, and again after Fit, which showed everything.
  const fitted = zoom === "fit";
  useLayoutEffect(() => {
    const pressed = byPress.current;
    byPress.current = false;
    const el = pane.current!;
    // A link or a name can lead to a group, which is no box to select, so it flashes.
    const group = [...drawn.svg.querySelectorAll<SVGGElement>(".gp")].find((n) => n.dataset.id === selected);
    if (group) {
      group.classList.add("is-flash");
      setTimeout(() => group.classList.remove("is-flash"), FLASH_MS);
    }
    const box = drawn.els.find((n) => n.dataset.id === selected) ?? group;
    if (!box || pressed) return;
    const [r, b] = [box.getBoundingClientRect(), el.getBoundingClientRect()];
    if (r.left < b.left || r.right > b.right) el.scrollLeft += r.left - b.left - (b.width - r.width) / 2;
    if (r.top < b.top || r.bottom > b.bottom) el.scrollTop += r.top - b.top - (b.height - r.height) / 2;
    // Not for a new drawing: its scroll stays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, fitted]);

  // Fit width and Fit height start at the drawing's top left corner. Not for a new drawing: its scroll stays.
  const asked = useRef(zoom);
  useLayoutEffect(() => {
    if (asked.current !== zoom && (zoom === "width" || zoom === "height")) pane.current!.scrollTo(0, 0);
    asked.current = zoom;
  }, [zoom]);

  // React listens to the wheel passively, and this one takes the scroll over: one axis at a time once the drawing has the focus.
  const onWheel = (ev: WheelEvent) => {
    const el = pane.current!;
    if (ev.ctrlKey || ev.metaKey) {
      ev.preventDefault();
      point.current = { x: ev.clientX, y: ev.clientY };
      return onZoom(limit(scale.current * Math.exp(-ev.deltaY * 0.0022)));
    }
    if (!el.contains(document.activeElement)) return;
    const unit = [1, 16, Math.max(el.clientWidth, el.clientHeight)][ev.deltaMode];
    const by = { x: ev.deltaX * unit, y: ev.deltaY * unit };
    const room = { x: el.scrollWidth > el.clientWidth + 1, y: el.scrollHeight > el.clientHeight + 1 };
    const axis = wheelAxis(by, room, ev.timeStamp - gesture.current.at > GESTURE_MS ? null : gesture.current.axis, ev.shiftKey);
    gesture.current = { at: ev.timeStamp, axis };
    if (!axis) return;
    ev.preventDefault();
    if (axis === "x") el.scrollLeft += Math.abs(by.x) > Math.abs(by.y) ? by.x : by.y;
    else el.scrollTop += by.y;
  };
  const wheel = useRef(onWheel);
  useLayoutEffect(() => {
    wheel.current = onWheel;
  });
  useEffect(() => {
    const el = pane.current!;
    const listen = (ev: WheelEvent) => wheel.current(ev);
    el.addEventListener("wheel", listen, { passive: false });
    return () => el.removeEventListener("wheel", listen);
  }, []);

  const press = (to: string | null) => {
    byPress.current = to !== selected;
    setOver(null);
    props.onPress(to);
  };
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const box = boxOf(ev.target);
    if (box) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      return press(idOf(box));
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const to: Record<string, Zoom> = { "+": limit(scale.current * STEP), "=": limit(scale.current * STEP), "-": limit(scale.current / STEP), 0: "width", 9: "height" };
    if (!(ev.key in to)) return;
    ev.preventDefault();
    onZoom(to[ev.key]);
  };
  const hover = (t: EventTarget | null) => {
    const box = t instanceof Element ? boxOf(t) : null;
    setOver(box && { id: idOf(box), repeat: !!box.dataset.of });
  };
  const endDrag = () => {
    suppress.current = !!drag.current?.moved;
    drag.current = null;
    pane.current!.classList.remove("is-drag");
  };

  return (
    <>
      <div
        ref={pane}
        role="region"
        aria-label={KEYS}
        title="Ctrl + scroll to zoom, drag to move"
        tabIndex={0}
        data-testid="board"
        className={light ? "board is-light" : "board"}
        onKeyDown={onKeyDown}
        onPointerOver={(ev) => ev.pointerType !== "touch" && hover(ev.target)}
        onPointerLeave={(ev) => ev.pointerType !== "touch" && setOver(null)}
        onFocus={(ev) => hover(ev.target)}
        onBlur={() => setOver(null)}
        onPointerDown={(ev) => {
          suppress.current = false;
          // Touch scrolls by itself.
          if (ev.pointerType !== "mouse" || ev.button !== 0 || boxOf(ev.target)) return;
          drag.current = { x: ev.clientX, y: ev.clientY, left: ev.currentTarget.scrollLeft, top: ev.currentTarget.scrollTop, moved: false };
        }}
        onPointerMove={(ev) => {
          const d = drag.current;
          if (!d) return;
          const [x, y] = [ev.clientX - d.x, ev.clientY - d.y];
          if (!d.moved && Math.hypot(x, y) > DRAG_PX) {
            d.moved = true;
            ev.currentTarget.setPointerCapture(ev.pointerId);
            ev.currentTarget.classList.add("is-drag");
          }
          if (!d.moved) return;
          ev.currentTarget.scrollLeft = d.left - x;
          ev.currentTarget.scrollTop = d.top - y;
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={(ev) => {
          if (suppress.current) return;
          const badge = (ev.target as Element).closest(".lnk-badge");
          const box = boxOf(ev.target);
          const link = box && drawn.links.get(box.dataset.id!);
          if (badge) {
            const to = linkedBox(badge.getAttribute("href")!);
            if (!to) return; // the browser opens it
            ev.preventDefault();
            return props.onLink(to.diagram, to.node);
          }
          if (link) return void link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          press(!box || idOf(box) === selected ? null : idOf(box));
        }}
      />
      <p className="board-trace text-xs text-muted-foreground" data-testid="trace">
        {traced ? (
          <>
            <b className="text-foreground">{traced.label}</b>
            {traceWords(traced, over?.id === traced.id && over.repeat, drawn.arrows, drawn.boxes)}
          </>
        ) : (
          IDLE
        )}
      </p>
    </>
  );
}
