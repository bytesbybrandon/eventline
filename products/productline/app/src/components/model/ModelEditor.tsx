import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CompletionList } from "./CompletionList";
import { blockSpans, loadCompletion, matchBracket, onBackspace, onEnter, onTab, onType, type Ask, type Edit, type Suggestion } from "@/lib/eventline-app";
import { paint } from "@/lib/model/highlight";
import { splitName } from "@/lib/model/board-lines";
import { reportError } from "@/lib/report-error";
import "./model-editor.css";

/** What the Model panel asks of the editor: one whole-text edit, such as Format, as one undo step (spec 074 FR-050). */
export interface EditorHandle {
  apply: (e: Edit) => void;
  /** The selection as it was last, kept while focus is on another control. */
  selection: () => [number, number];
  /** Where the caret is, or null while the focus is elsewhere (spec 078 FR-022). */
  caret: () => number | null;
  /** Scrolls a line into view, when it is not. */
  reveal: (line: number) => void;
}

interface Props {
  text: string;
  readOnly: boolean;
  /** The last model that parsed, whose names complete.js offers when the text around the caret gives none (FR-030). */
  names: unknown;
  /** The line of the parser's first error, marked beside the text (FR-052). */
  errorLine?: number;
  describedBy?: string;
  autoFocus: boolean;
  onFocused: () => void;
  onType: (text: string) => void;
  onLeave: () => void;
  handle: React.Ref<EditorHandle>;
  /** The lines of the selected box, and its name, marked in them (spec 078 FR-023). */
  lit?: number[];
  litName?: string;
  /** The reader moved the caret, by click or by key. */
  onCaret?: () => void;
}

const ESC_TAB_MS = 1500;
const MOVES = /^(Arrow(Left|Right)|Home|End|PageUp|PageDown)$/;
const OPENERS = "{[(\"}])";
type Key = React.KeyboardEvent<HTMLTextAreaElement>;
const modified = (ev: Key) => ev.ctrlKey || ev.altKey || ev.metaKey;
const lineTop = (n: number) => `calc(var(--me-pad) + ${n - 1} * var(--me-line))`;
const ctrlOnly = (ev: Key) => ev.ctrlKey && !ev.altKey && !ev.metaKey;

/**
 * The editing help for a key, as editing.js says (FR-040): never with Ctrl, Alt or Meta, nor on read-only text.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (every key)
 * - Complexity: O(L) where L = line length, editing.js's functions
 * - Cyclomatic Complexity (CC): 11 measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: not measured by node --test; e2e editor.spec.ts reaches each key; target >= 70%
 * - CRAP Score: 11.0 at full coverage; threshold <= 15
 * - Caching: none
 */
function helpFor(ev: Key, ta: HTMLTextAreaElement): Edit | null {
  if (ta.readOnly || modified(ev)) return null;
  const [t, s, e] = [ta.value, ta.selectionStart, ta.selectionEnd];
  if (ev.key === "Tab") return onTab(t, s, e, ev.shiftKey);
  if (ev.shiftKey && (ev.key === "Enter" || ev.key === "Backspace")) return null;
  if (ev.key === "Enter") return onEnter(t, s, e);
  if (ev.key === "Backspace") return onBackspace(t, s, e);
  return ev.key.length === 1 && OPENERS.includes(ev.key) ? onType(t, s, e, ev.key) : null;
}

// Completion, once per page; after a failure, again at the next focus.
let suggestAt: Ask | null = null;
let loading: Promise<void> | null = null;
const loadOnce = () =>
  (loading ??= loadCompletion().then(
    (m) => { suggestAt = m.suggestAt; },
    (error) => {
      loading = null;
      reportError(error, "suggestions couldn't be loaded");
    },
  ));

/**
 * The Model's text editor (spec 074 FR-020 to FR-042): a text box over its highlighted copy, with eventline's completion
 * and editing help from complete.js and editing.js, each edit one step of the browser's undo.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (every key: the highlight is the whole text again, research R3; SC-002 is 50 ms at 30 kB)
 * - Complexity: O(T) per key where T = text length, the highlight; at most two parses for a suggestion, 2.4 ms at 24 kB
 * - Cyclomatic Complexity (CC): each inner function on its own: onKeyDown 12, listKey 10, openList 6, accept 1,
 *   applyEdit 5, placeList 6, paintMatch 3 and 5 in its loop, measureAt 1, reveal 3, measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: not measured by node --test; e2e editor.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: at most 12.0 at full coverage; threshold <= 15
 * - Caching: the highlight is memoised on the text
 */
export function ModelEditor(p: Props) {
  const listId = useId();
  const hintId = useId();
  const ta = useRef<HTMLTextAreaElement>(null);
  const hl = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const listEl = useRef<HTMLUListElement>(null);
  const boxes = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const [list, setList] = useState<Suggestion | null>(null);
  const [active, setActive] = useState(0);
  const inserting = useRef(false);
  const escAt = useRef(0);
  const html = useMemo(() => paint(p.text, blockSpans(p.text)) + "\n", [p.text]);

  const rows = useMemo(() => p.text.split("\n"), [p.text]);

  // A list asked for before completion arrived: whether by Ctrl+Space, or null for none.
  const awaited = useRef<boolean | null>(null);
  const openNow = useRef<(forced: boolean) => void>(() => {});
  const close = useCallback(() => {
    awaited.current = null;
    setList(null);
  }, []);

  // Where character `at` lands in the text box, laid out in the hidden probe, which is emptied after.
  const measureAt = (at: number, ch: string) => {
    const box = probe.current!;
    box.style.width = `${ta.current!.clientWidth}px`;
    box.textContent = ta.current!.value.slice(0, at);
    const mark = box.appendChild(document.createElement("span"));
    mark.textContent = ch;
    const r = { left: mark.offsetLeft, top: mark.offsetTop, width: mark.offsetWidth, height: mark.offsetHeight };
    box.textContent = "";
    return r;
  };

  const openList = (forced: boolean) => {
    const t = ta.current!;
    if (t.readOnly || t.selectionStart !== t.selectionEnd) return close();
    if (!suggestAt) {
      awaited.current = forced;
      return void loadOnce().then(() => {
        // Not after Escape, which is the last key while escAt is set.
        if (suggestAt && awaited.current !== null && !escAt.current) openNow.current(awaited.current);
      });
    }
    awaited.current = null;
    const r = suggestAt({ text: t.value, caret: t.selectionStart }, p.names, forced);
    setList(r);
    setActive(r?.fresh ? -1 : 0);
  };

  // The list as this render opens it, for completion that arrives later.
  useLayoutEffect(() => {
    openNow.current = openList;
  });

  // Each edit goes through execCommand, so it is one step of the browser's undo and an input event for the project (FR-023).
  const applyEdit = (e: Edit, quiet = false) => {
    const t = ta.current!;
    inserting.current = true;
    t.setSelectionRange(e.from, e.to);
    if (e.insert !== t.value.slice(e.from, e.to)) document.execCommand(e.insert ? "insertText" : "delete", false, e.insert);
    t.setSelectionRange(e.selStart, e.selEnd);
    inserting.current = false;
    if (!quiet) openList(false);
  };

  const accept = (i: number) => {
    const it = list!.items[i];
    close();
    ta.current!.focus();
    // Quiet, unless the caret now stands inside the option's brackets, where words may be known.
    const inside = /\W$/.test(it.insert.slice(0, it.caretOffset));
    applyEdit({ from: list!.from, to: list!.to, insert: it.insert, selStart: list!.from + it.caretOffset, selEnd: list!.from + it.caretOffset }, !inside);
  };

  useImperativeHandle(p.handle, () => ({
    apply: (e: Edit) => {
      ta.current!.focus();
      applyEdit(e, true);
    },
    selection: () => [ta.current!.selectionStart, ta.current!.selectionEnd],
    caret: () => (document.activeElement === ta.current ? ta.current!.selectionStart : null),
    reveal: (line: number) => {
      const t = ta.current!;
      const lh = parseFloat(getComputedStyle(t).lineHeight);
      const top = (line - 1) * lh;
      if (top < t.scrollTop || top + 2 * lh > t.scrollTop + t.clientHeight) t.scrollTop = top - t.clientHeight / 4;
    },
  }));

  // The keys of an open list (FR-032); false lets the key reach the text.
  const listKey = (ev: Key) => {
    const n = list!.items.length;
    if (ev.key === "ArrowDown") setActive((a) => (a + 1) % n);
    else if (ev.key === "ArrowUp") setActive((a) => (a > 0 ? a : n) - 1);
    else if ((ev.key === "Tab" || ev.key === "Enter") && !ev.shiftKey && !modified(ev)) {
      // None chosen where the word may be a new name (spec 079 FR-031): Tab takes the first, Enter is the text's.
      if (ev.key === "Enter" && active < 0) {
        close();
        return false;
      }
      accept(Math.max(active, 0));
    }
    else if (ev.key === "Escape") {
      ev.stopPropagation();
      close();
    } else return false;
    ev.preventDefault();
    return true;
  };

  const onKeyDown = (ev: Key) => {
    performance.mark("pl:keydown"); // SC-002 and SC-003 measure from here
    if (ev.nativeEvent.isComposing || ev.keyCode === 229) return;
    if (ev.key === " " && ctrlOnly(ev)) {
      ev.preventDefault();
      return openList(true);
    }
    if (list && listKey(ev)) return;
    if (ev.key === "Shift") return; // Shift+Tab presses Shift first
    const escaped = Date.now() - escAt.current < ESC_TAB_MS;
    escAt.current = ev.key === "Escape" ? Date.now() : 0;
    if (ev.key === "Tab" && escaped) return; // Esc then Tab: focus leaves the editor (FR-042)
    const e = helpFor(ev, ta.current!);
    if (e) {
      ev.preventDefault();
      applyEdit(e);
    }
  };

  // The list sits below the caret's line, above it when there is no room, inside the editor (FR-033).
  const placeList = useCallback(() => {
    const t = ta.current, ul = listEl.current;
    if (!t || !ul || !list) return;
    const host = t.parentElement!;
    const lh = parseFloat(getComputedStyle(t).lineHeight) || 20;
    const m = measureAt(list.from, "​");
    const x = m.left - t.scrollLeft;
    let y = m.top - t.scrollTop + lh;
    const maxX = host.clientWidth - ul.offsetWidth - 4, maxY = host.clientHeight - ul.offsetHeight - 4;
    if (y > maxY) y = m.top - t.scrollTop - ul.offsetHeight;
    ul.style.left = `${Math.max(4, Math.min(x, maxX))}px`;
    ul.style.top = `${Math.max(4, Math.min(y, maxY))}px`;
  }, [list]);

  // The bracket beside the caret and its partner, outlined while focused (FR-041); decoration only.
  const paintMatch = () => {
    const t = ta.current!;
    const m = document.activeElement === t && t.selectionStart === t.selectionEnd ? matchBracket(t.value, t.selectionStart) : null;
    boxes.forEach((ref, i) => {
      const b = ref.current!;
      b.hidden = !m;
      if (!m) return;
      const r = measureAt(m[i], t.value[m[i]]);
      const x = r.left - t.scrollLeft, y = r.top - t.scrollTop;
      b.hidden = x < 0 || y < 0 || x + r.width > t.clientWidth || y + r.height > t.clientHeight;
      Object.assign(b.style, { left: `${x}px`, top: `${y}px`, width: `${r.width}px`, height: `${r.height}px` });
    });
  };
  const hideMatch = () => boxes.forEach((b) => (b.current!.hidden = true));

  // The highlighted copy and the error mark follow the text box's scroll.
  const follow = () => {
    const t = ta.current!;
    hl.current!.style.transform = `translate(${-t.scrollLeft}px, ${-t.scrollTop}px)`;
    marks.current!.style.transform = `translateY(${-t.scrollTop}px)`;
  };

  useLayoutEffect(placeList, [placeList, active]);
  useLayoutEffect(() => {
    if (list) listEl.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [list, active]);
  // SC-002: the first frame after the highlight changed.
  useLayoutEffect(() => {
    const f = requestAnimationFrame(() => performance.mark("pl:painted"));
    return () => cancelAnimationFrame(f);
  }, [html]);
  useEffect(() => {
    if (!p.autoFocus) return;
    // A frame later, once the menu that opened this project has closed and released focus.
    const f = requestAnimationFrame(() => {
      ta.current?.focus();
      p.onFocused();
    });
    return () => cancelAnimationFrame(f);
    // Only when the editor appears for a project (FR-013).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="model-editor">
      {/* Before the text, so a mark lies under it: the error's colour is opaque. */}
      <div className="me-marks" aria-hidden="true">
        <div ref={marks}>
          {p.lit?.map((n) => (
            <div key={n} className="me-lit" data-testid="lit-line" data-line={n} style={{ top: lineTop(n) }}>
              {splitName(rows[n - 1] ?? "", p.litName ?? "").map(([part, named], i) => (named ? <mark key={i}>{part}</mark> : part))}
            </div>
          ))}
          {p.errorLine && (
            <span className="me-err" data-testid="error-mark" style={{ top: lineTop(p.errorLine) }}>
              !
            </span>
          )}
        </div>
      </div>
      <div className="me-hl" aria-hidden="true">
        <div ref={hl} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div ref={probe} className="me-probe" aria-hidden="true" />
      <textarea
        ref={ta}
        data-testid="model-text"
        role="combobox"
        aria-label="eventline model"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={list !== null}
        aria-activedescendant={list && active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={[hintId, p.describedBy].filter(Boolean).join(" ")}
        value={p.text}
        readOnly={p.readOnly}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        placeholder="Type or paste an eventline model."
        onChange={(e) => {
          p.onType(e.target.value);
          if (!inserting.current && !(e.nativeEvent as InputEvent).isComposing) openList(false);
        }}
        onKeyDown={onKeyDown}
        onKeyUp={(e) => {
          if (MOVES.test(e.key)) close();
          paintMatch();
          if (MOVES.test(e.key)) p.onCaret?.();
        }}
        onMouseDown={close}
        onMouseUp={paintMatch}
        onClick={p.onCaret}
        onSelect={paintMatch}
        onFocus={() => {
          void loadOnce();
          paintMatch();
        }}
        onBlur={() => {
          close();
          hideMatch();
          p.onLeave();
        }}
        onScroll={() => {
          follow();
          placeList();
          paintMatch();
        }}
        onCompositionStart={close}
      />
      <span id={hintId} hidden>
        Press Escape, then Tab, to leave the editor.
      </span>
      <CompletionList id={listId} listRef={listEl} list={list} active={active} onPick={accept} />
      {boxes.map((b, i) => (
        <div key={i} ref={b} className="me-match" aria-hidden="true" hidden />
      ))}
    </div>
  );
}
