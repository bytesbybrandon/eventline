import { useEffect, useRef, type RefObject } from "react";
import { clamp, easeInOut, fold, foldAt, heroGoal, passed, sheetPull, towards, type Place, type Room } from "@/lib/frontline-film";

// Moves the landing page's film (spec 076 FR-013, FR-014), as the mock's landing.js and peel.js do. It reads the scroll and never sets
// or stops it, except when a press asks for the first sheet to come off. It writes custom properties, inert and class names on the page's
// elements, outside React, so no screen is drawn again for a frame. frontline-film.ts holds the numbers.

const still = matchMedia("(prefers-reduced-motion: reduce)");
const tall = matchMedia("(min-width: 60rem) and (min-height: 36rem) and (prefers-reduced-motion: no-preference)"); // the same query as in the CSS
const roomNow = (): Room => (still.matches ? "still" : tall.matches ? "tall" : "small");
const smooth = (): ScrollBehavior => (still.matches ? "auto" : "smooth");

/** One sheet on its host, which comes away at `lean` radians. */
function film(host: HTMLElement, lean: number, off: AbortSignal) {
  let k = 0;
  let frame = 0;
  const draw = () => {
    for (const [name, value] of Object.entries(fold(k, host.offsetWidth, host.offsetHeight, lean))) host.style.setProperty(name, value);
    host.classList.toggle("is-off", k === 1);
  };
  const set = (value: number) => { k = clamp(value); draw(); };
  const to = (goal: number, ms: number, then = () => {}) => {
    cancelAnimationFrame(frame);
    const [from, start] = [k, performance.now()];
    const step = (now: number) => {
      const p = still.matches ? 1 : clamp((now - start) / ms);
      set(from + (goal - from) * easeInOut(p));
      if (p < 1) frame = requestAnimationFrame(step);
      else then();
    };
    step(start);
  };
  const watch = new ResizeObserver(draw);
  watch.observe(host);
  off.addEventListener("abort", () => { watch.disconnect(); cancelAnimationFrame(frame); });
  const covers = (x: number, y: number) => x * Math.cos(lean) + y * Math.sin(lean) < foldAt(k, host.offsetWidth, host.offsetHeight, lean);
  draw();
  return { set, to, covers, get k() { return k; } };
}
type Film = ReturnType<typeof film>;

/** Moves a sheet some of the way to where it should be, and says whether it got there. */
function ease(it: Film, goal: number, rate: number, ms: number): boolean {
  if (it.k !== goal) it.set(towards(it.k, goal, rate, ms, still.matches));
  return it.k === goal;
}

const placeOf = (el: HTMLElement): Place => {
  const { top, height } = el.getBoundingClientRect();
  return { top, height, window: innerHeight };
};

interface Events { onPull: (key: string) => void; onPassed: () => void; onTally: (shown: boolean) => void }

function start(root: HTMLElement, on: () => Events, off: AbortSignal) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  const [act, stage, say, easel, screen, wall, tilesBox, last] = [".act", ".peel", ".film--say", ".easel", ".easel__screen", ".wall", ".tiles", ".last__top"].map((s) => get(s));
  const listen = (el: EventTarget, type: string, run: (ev: Event) => void) => el.addEventListener(type, run, { signal: off, passive: true });
  const first = film(stage, 0.6, off);
  const tiles = all(".tile").map((el) => ({ el, key: el.dataset.gap!, it: film(el, 0.5, off), rest: 0.05, pulled: 0 }));
  const strips = all(".strip").map((el) => ({ key: el.dataset.gap!, it: film(el, 0.9, off), off: false }));
  let open = new Set([...tiles, ...strips].map((t) => t.key));
  let [lift, gone, moving, atEnd, before, tally] = [0, false, false, false, 0, false];

  const goal = () => heroGoal(roomNow(), placeOf(act), gone, lift);

  function pullTiles(ms: number): boolean {
    const [room, place] = [roomNow(), placeOf(wall)];
    let there = true;
    tiles.forEach((t, i) => {
      t.pulled = Math.max(t.pulled, sheetPull(room, i, place, t.el.getBoundingClientRect().top)); // film doesn't stick back down
      if (open.has(t.key) && t.pulled > 0.6) on().onPull(t.key); // past here it lets go by itself, if the engine agrees
      const want = open.has(t.key) ? Math.max(t.rest, Math.min(t.pulled, 0.6)) : 1;
      if (!ease(t.it, want, open.has(t.key) ? 11 : 4, ms)) there = false;
      t.el.classList.toggle("is-moving", t.it.k > 0.14 && t.it.k < 1);
    });
    return there;
  }

  function paintHead() {
    const top = stage.getBoundingClientRect().top;
    for (const a of all(".head a")) {
      const box = a.getBoundingClientRect();
      a.classList.toggle("is-on-film", first.covers(box.left + box.width / 2, box.top + box.height / 2 - top));
    }
    say.inert = first.k > 0.9;
  }

  function showTally() {
    const shown = first.k >= 0.9 && !atEnd;
    if (shown !== tally) on().onTally(tally = shown);
  }

  function step(now: number) {
    if (off.aborted) return;
    const ms = Math.min(now - before, 50);
    before = now;
    const there = ease(first, goal(), tall.matches ? 11 : 4, ms);
    const rest = pullTiles(ms);
    if (passed(roomNow(), placeOf(act), get("#said").getBoundingClientRect().top)) on().onPassed();
    paintHead();
    showTally();
    moving = !(there && rest);
    if (moving) requestAnimationFrame(step);
  }
  function kick() {
    if (moving) return;
    moving = true;
    before = performance.now();
    requestAnimationFrame(step);
  }

  /** Takes the first sheet off without anyone having to scroll for it. */
  function reveal() {
    gone = true;
    scrollTo({ top: tall.matches ? act.offsetTop + (act.offsetHeight - innerHeight) * 0.72 : act.offsetTop, behavior: smooth() });
    kick();
  }

  /** Makes the screen as large as its side of the bench, and the parts under the sheets small enough for the wall, all by the same amount. */
  function fit() {
    const parts = all(".tiles .sheet");
    for (const el of [screen, ...parts]) el.style.zoom = "1";
    if (tall.matches) {
      screen.style.zoom = String(Math.min(easel.clientWidth / screen.offsetWidth, easel.clientHeight / screen.offsetHeight, 1.2));
      const highest = (els: HTMLElement[]) => Math.max(...els.map((el) => el.offsetHeight));
      const room = tilesBox.clientHeight - highest(all(".tile__fix")) - highest(all(".tile__code")) - 80; // the space around the rows
      const zoom = String(Math.max(0.5, Math.min(1, room / highest(parts))));
      for (const part of parts) part.style.zoom = zoom;
    }
    kick();
  }

  /** Each closed gap takes a strip off the last line, but only while someone is there to see it. */
  function settleStrips() {
    if (!atEnd) return;
    let turn = 0;
    for (const s of strips) {
      const away = !open.has(s.key);
      if (away === s.off) continue;
      s.off = away;
      if (away) setTimeout(() => { if (s.off && !off.aborted) s.it.to(1, 1100); }, still.matches ? 0 : 140 * turn++);
      else s.it.to(0, 1);
    }
  }

  /** Peels a scrap off the place the message now has, measured before the engine cleared it. */
  function scrap(box: DOMRect) {
    const at = easel.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "scrap";
    el.append(...[...get(".strip").children].map((layer) => layer.cloneNode(true)));
    Object.assign(el.style, { left: `${box.left - at.left}px`, top: `${box.top - at.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    easel.append(el);
    const gone = new AbortController();
    film(el, 0.3, gone.signal).to(1, 850, () => { gone.abort(); el.remove(); });
  }

  listen(window, "scroll", () => {
    if (scrollY > 24 && !still.matches) gone = true; // with reduced motion only a press takes it off
    kick();
  });
  listen(window, "resize", fit);
  listen(still, "change", fit);
  const peel = get(".btn--sheet");
  const lifts: [EventTarget, (up: boolean) => void][] = [
    [peel, (up) => { lift = up ? 0.06 : 0; }],
    ...tiles.map((t): [EventTarget, (up: boolean) => void] => [t.el.querySelector("button")!, (up) => { t.rest = up ? 0.13 : 0.05; }]),
  ];
  for (const [el, nudge] of lifts) {
    for (const type of ["pointerenter", "focus"]) listen(el, type, () => { nudge(true); kick(); });
    for (const type of ["pointerleave", "blur"]) listen(el, type, () => { nudge(false); kick(); });
  }
  listen(stage, "click", (ev) => { // the loose corner
    const { left, top } = stage.getBoundingClientRect();
    const { clientX, clientY } = ev as MouseEvent;
    if (first.k < 0.3 && !first.covers(clientX - left + 60, clientY - top + 60)) reveal();
  });
  listen(get(".ask"), "focusin", () => { if (goal() < 0.9) reveal(); });
  const end = new IntersectionObserver(([entry]) => { atEnd = entry.isIntersecting; settleStrips(); showTally(); }, { threshold: 0.4 });
  end.observe(last);
  off.addEventListener("abort", () => end.disconnect());
  document.fonts.ready.then(() => { if (!off.aborted) fit(); });
  fit();
  return {
    reveal,
    scrap,
    /** Tells the film which gaps the engine still reports. */
    settle(keys: Set<string>) { open = keys; settleStrips(); kick(); },
  };
}
export type Peeling = ReturnType<typeof start>;

/**
 * Runs the film on the page under `root` while it is mounted.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one frame loop, only while something moves)
 * - Complexity: O(g) per frame where g = gaps, with one read and one write pass per sheet
 * - Cyclomatic Complexity (CC): the highest function here 7 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: e2e-frontline only; the numbers are in frontline-film.ts, under node --test; target >= 80%
 * - CRAP Score: 7.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function usePeeling(root: RefObject<HTMLElement | null>, events: Events, open: Set<string>): RefObject<Peeling | null> {
  const peeling = useRef<Peeling | null>(null);
  const on = useRef(events);
  useEffect(() => { on.current = events; });
  useEffect(() => {
    const off = new AbortController();
    peeling.current = start(root.current!, () => on.current, off.signal);
    return () => { off.abort(); peeling.current = null; };
  }, [root]);
  const keys = [...open].join(" ");
  useEffect(() => { peeling.current?.settle(new Set(keys ? keys.split(" ") : [])); }, [keys]);
  return peeling;
}

/** Scrolls to a place on the page, or jumps there with reduced motion. */
export const bring = (el: HTMLElement) => el.scrollIntoView({ block: "center", behavior: smooth() });
export const isStill = () => still.matches;
