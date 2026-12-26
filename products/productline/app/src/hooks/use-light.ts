import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { EditorHandle } from "@/components/model/ModelEditor";
import type { Part, Shown } from "@/lib/frontline";
import { elementAt, marksOf, placeAt, runsOf, sameElement } from "@/lib/frontline-lines";
import { lineBefore, litLines } from "@/lib/model/board-lines";

/** What to light and scroll to: a line of the text the engine read. An action keeps the page where it is. No line puts the light out. */
export interface Target { line?: number; stay?: boolean }

interface Options {
  text: string;
  shown: Shown | null;
  /** The text `shown` was read from; the marks follow it while the text is ahead. */
  from: string;
  pending: boolean;
  target: Target;
  editor: React.RefObject<EditorHandle | null>;
}

const lineAt = (text: string, at: number) => text.slice(0, at).split("\n").length;
const OPEN = ".board .one";

/**
 * The light on one element's lines and on its part of the open screen, from either side, as the mock's light() does (spec 081 FR-020 to
 * FR-022). The part is lit by an attribute and not by state, so that pointing does not draw the whole board again.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key and pointer move)
 * - Complexity: O(l + p) per render where l, p = lines and parts
 * - Cyclomatic Complexity (CC): 7 measured by ESLint's complexity rule, its scroll effect 12; target <= 12
 * - Branch Coverage: e2e-frontline only; the decisions are in frontline-lines.ts, under node --test; target >= 80%
 * - CRAP Score: 12.0 at full coverage; threshold <= 15
 * - Caching: the marks per engine result, the line map per text
 */
export function useLight({ text, shown, from, pending, target, editor }: Options) {
  const [part, setPart] = useState<Part>();
  const [caret, setCaret] = useState(0);
  const done = useRef<Target>(target);
  const count = useMemo(() => text.split("\n").length, [text]);
  const before = useMemo(() => lineBefore(text.split("\n"), from.split("\n")), [text, from]);
  const marks = useMemo(() => (shown ? marksOf(shown) : []), [shown]);
  const lit = shown && part ? sameElement(shown.drawn, part) : undefined;

  const point = (line: number) => {
    const at = shown && line >= 1 && line <= count ? elementAt(shown.drawn, before(line - 1)) : undefined;
    if (at) setPart(at);
  };
  const read = (box: HTMLTextAreaElement) => {
    const line = lineAt(box.value, box.selectionStart);
    setCaret(line);
    point(line);
  };

  // An action can move the caret's line while the focus is elsewhere.
  useEffect(() => setCaret((c) => c && lineAt(text, editor.current!.selection()[0])), [text, editor]);

  // Pointing at a part of the open screen.
  useEffect(() => {
    const over = (e: PointerEvent) => {
      const at = (e.target as Element).closest<HTMLElement>(`${OPEN} [data-line]`);
      if (at && shown) setPart(elementAt(shown.drawn, Number(at.dataset.line)));
    };
    document.addEventListener("pointerover", over);
    return () => document.removeEventListener("pointerover", over);
  }, [shown]);

  // After every render, since the board may have drawn other parts.
  useLayoutEffect(() => {
    document.querySelectorAll("[data-lit]").forEach((el) => el.removeAttribute("data-lit"));
    if (lit) document.querySelector(`${OPEN} [data-line="${lit.line}"]`)?.setAttribute("data-lit", "");
  });

  // An opened gap, once the engine has read the text the line is in (FR-021).
  useEffect(() => {
    if (done.current === target || (target.line && pending)) return;
    done.current = target;
    const at = shown && target.line ? elementAt(shown.drawn, target.line) : undefined;
    setPart(at);
    if (!at) return;
    const y = window.scrollY;
    const now = Array.from({ length: count }, (_, i) => i).find((i) => before(i) === target.line);
    if (now !== undefined) editor.current!.reveal(now + 1);
    const box = document.querySelector(`${OPEN} [data-line="${at.line}"]`);
    box?.scrollIntoView({ block: "nearest" });
    box?.querySelector("[data-said]")?.scrollIntoView({ block: "nearest" });
    if (target.stay) window.scrollTo(0, y);
  }, [target, pending, shown, before, count, editor]);

  return {
    count,
    runs: runsOf(marks, before, count),
    lit: lit ? litLines([[lit.line, lit.endLine]], text, from) : [],
    place: shown && caret && caret <= count ? { ...placeAt(shown, before(caret - 1)), line: before(caret - 1) } : null,
    point,
    read,
  };
}
