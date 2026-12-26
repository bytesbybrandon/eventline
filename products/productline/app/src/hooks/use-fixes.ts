import { useMemo, useRef, useState } from "react";
import type { EditorHandle } from "@/components/model/ModelEditor";
import type { Shown } from "@/lib/frontline";
import type { Gap } from "@/lib/frontline-gaps";
import type { Target } from "@/hooks/use-light";
import { wroteLines } from "@/lib/frontline-lines";
import { changeBetween, placeOf, settle, wordsAfter, type Ask, type Copy } from "@/lib/frontline-fix";

/** What the panel says after a press, and the lines to copy under the gap they are for when nothing was written. */
export interface Note { says: string; gap?: Gap; copy?: Copy[] }
/** Where focus goes once the engine has read the text: a gap by its place in the list, or the Undo button. */
export type FocusNext = number | "undo";

interface Options {
  text: string;
  /** The engine's result for exactly this text; null while it is pending or the text does not parse. */
  shown: Shown | null;
  editor: React.RefObject<EditorHandle | null>;
  setText: (text: string, typed: boolean) => void;
  onShow: (screen: string | null, state?: string, at?: Target) => void;
}

const box = () => document.querySelector<HTMLTextAreaElement>("#model-pane textarea")!;
const LARGE = 4000;

/**
 * A change that spans much of the text, as when a suggestion's parts are far apart, still one step of the browser's undo.
 * Chromium's insertText, which the editor uses, takes 640 ms for 1,000 lines, and this 11 ms. False when the browser does not do it.
 */
function insertLarge({ from, to, insert }: ReturnType<typeof changeBetween>, next: string): boolean {
  if (insert.length < LARGE) return false;
  box().focus();
  box().setSelectionRange(from, to);
  // The parser drops the first newline in a pre, so it gets one to drop.
  document.execCommand("insertHTML", false, `<pre>\n${insert.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`);
  return box().value === next;
}

/**
 * The corrective actions and their Undo (spec 081 FR-001 to FR-009). Each goes through the editor as one step of the browser's undo.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs once per press; spec 081 FR-027 is 300 ms on the 10x model)
 * - Complexity: O(1) per render, settle's per press
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its write 3, act 7, undo 2 and type 2; target <= 12
 * - Branch Coverage: e2e-frontline only; the decisions are in frontline-fix.ts, under node --test; target >= 80%
 * - CRAP Score: 7.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function useFixes({ text, shown, editor, setText, onShow }: Options) {
  // The text before each action, for Undo.
  const [before, setBefore] = useState<string[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const focusNext = useRef<FocusNext | null>(null);
  const writing = useRef(false);
  const wrote = useMemo(() => {
    const steps = [...before, text].map((t) => t.split("\n"));
    return steps.slice(1).reduce<number[]>((lines, now, i) => wroteLines(steps[i], now, lines), []);
  }, [before, text]);

  const write = (next: string) => {
    const [had, y] = [document.activeElement as HTMLElement | null, window.scrollY];
    const change = changeBetween(text, next);
    const caret = change.from + change.insert.length;
    writing.current = true;
    if (!insertLarge(change, next)) editor.current!.apply({ ...change, selStart: caret, selEnd: caret });
    writing.current = false;
    // The editor has already sent the same text through type, unless the browser refused its edit.
    setText(next, false);
    // The editor takes focus and, where the panes stack, pulls the page down to itself.
    had?.focus({ preventScroll: true });
    window.scrollTo(0, y);
  };

  const act = (gap: Gap, ask: Ask, index: number) => {
    if (!shown) return;
    const r = settle(text, shown, gap, ask);
    if (!r.ok) {
      setNote({ says: "Nothing was written, because no place in the text is safe for it. What to change by hand is under the gap.", gap, copy: r.copy });
      return;
    }
    const at = placeOf(shown, gap);
    write(r.text);
    editor.current!.reveal(r.line);
    setBefore((b) => [...b, text]);
    setNote({ says: wordsAfter(r, ask) });
    focusNext.current = index;
    const to = { line: r.line, stay: true };
    if ("put" in ask) onShow(ask.put || r.screen!, "normal", to);
    else if (!("projection" in ask) && at.screen) onShow(at.screen, at.state, to);
  };

  const undo = () => {
    const was = before[before.length - 1];
    write(was);
    setBefore(before.slice(0, -1));
    setNote({ says: "Undone." });
    focusNext.current = before.length > 1 ? "undo" : 0;
  };

  const clear = () => { setBefore([]); setNote(null); };
  // Any change the buttons did not make ends their Undo, so it never touches text it did not write (FR-009).
  const type = (next: string) => {
    if (writing.current) return;
    performance.mark("pl:key");
    clear();
    setText(next, true);
  };
  return { note, wrote, canUndo: before.length > 0, focusNext, act, undo, type, clear };
}
export type Fixes = ReturnType<typeof useFixes>;
