import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ModelEditor, type EditorHandle } from "@/components/model/ModelEditor";
import { ModelLines } from "@/components/frontline/ModelLines";
import { useLight, type Target } from "@/hooks/use-light";
import type { Shown } from "@/lib/frontline";
import { MOST } from "@/lib/frontline-models";
import { MIN_WIDTH, maxWidth, type useModelPane } from "@/hooks/use-model-pane";

// The model beside the screens (spec 081): spec 074's editor as it is, dressed by frontline.css, and the handle that sizes its pane.

const STEP = 24;
type Pane = ReturnType<typeof useModelPane>;

/**
 * The handle between the model and the screens, as the mock's resize.js: a drag, the arrow keys, Home, End, and a double-click for the default.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per move
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its pointer handlers 4 and 3; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 4.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Handle({ pane, size }: { pane: Pane; size: () => number }) {
  const drag = useRef<{ x: number; width: number; now: number } | null>(null);
  const [now, setNow] = useState(MIN_WIDTH);
  const [most, setMost] = useState(maxWidth);
  // What the handle reports is the width as drawn, which the window's own limit can hold below the width that was set.
  useLayoutEffect(() => {
    const read = () => { setNow(size()); setMost(maxWidth()); };
    read();
    addEventListener("resize", read);
    return () => removeEventListener("resize", read);
  }, [pane.width, pane.hidden, size]);
  const key = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: size() - STEP, ArrowRight: size() + STEP, Home: MIN_WIDTH, End: maxWidth() }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pane.save(pane.change(to));
  };
  return (
    <div
      className="resize"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-controls="model-pane"
      aria-label="Resize the model"
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={most}
      aria-valuenow={now}
      aria-valuetext={`${now} pixels wide`}
      title="Drag to resize. Double-click for the default width."
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, width: size(), now: 0 };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d && (d.now || e.clientX !== d.x)) d.now = pane.change(d.width + e.clientX - d.x);
      }}
      onLostPointerCapture={() => {
        if (drag.current?.now) pane.save(drag.current.now);
        drag.current = null;
      }}
      onDoubleClick={pane.reset}
      onKeyDown={key}
    />
  );
}

interface Props {
  name: string;
  /** An example as it ships, whose name can't change. */
  example: boolean;
  /** One per model opened, so that each has its own editor and its own undo. */
  id: number;
  onName: (name: string) => void;
  onDownload: () => void;
  text: string;
  shown: Shown | null;
  /** The text `shown` was read from, and whether a newer one is still to be read. */
  from: string;
  pending: boolean;
  /** The lines the actions wrote. */
  wrote: number[];
  target: Target;
  errorLine?: number;
  pane: Pane;
  off: boolean;
  onType: (text: string) => void;
  onShow: (screen: string, state: string, at: Target) => void;
  handle: React.RefObject<EditorHandle | null>;
}

/** The model's name, taken when the box is left or on Enter, and Download. */
function NameBox({ name, fixed, off, onName, onDownload }: { name: string; fixed: boolean; off: boolean; onName: (name: string) => void; onDownload: () => void }) {
  const [now, setNow] = useState(name);
  useEffect(() => setNow(name), [name]);
  return (
    <form className="name" onSubmit={(e) => { e.preventDefault(); onName(now); }}>
      <label htmlFor="model-name">Name</label>
      <input id="model-name" value={now} readOnly={fixed} disabled={off} autoComplete="off" spellCheck={false} onChange={(e) => setNow(e.target.value)} onBlur={() => { onName(now); if (!now.trim()) setNow(name); }} />
      <button type="button" className="btn" disabled={off} onClick={onDownload}>Download</button>
    </form>
  );
}

/** The line of the text the pointer is on. */
function lineUnder(e: React.PointerEvent): number {
  const box = e.target as HTMLElement;
  const { lineHeight, paddingTop } = getComputedStyle(box);
  return Math.floor((e.clientY - box.getBoundingClientRect().top - parseFloat(paddingTop) + box.scrollTop) / parseFloat(lineHeight)) + 1;
}

/**
 * The model pane and its handle. Hidden, the pane is clipped and out of the tab order but still laid out: with display none or inert,
 * an edit from the coverage panel is lost or damages the browser's undo.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (holds the editor, which runs on every key)
 * - Complexity: O(l) per render where l = lines, plus the editor's
 * - Cyclomatic Complexity (CC): 14 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 80%
 * - CRAP Score: 14.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function ModelPane({ name, example, id, onName, onDownload, text, shown: drawn, from, pending, wrote, target, errorLine, pane, off, onType, onShow, handle }: Props) {
  const large = text.length > MOST;
  // A text too large to draw is plain: no colours, marks or names, whose work on every key would freeze the page.
  const shown = large ? null : drawn;
  const el = useRef<HTMLElement>(null);
  const size = useRef(() => Math.round(el.current!.getBoundingClientRect().width)).current;
  useEffect(() => { el.current!.querySelector("textarea")!.tabIndex = pane.hidden ? -1 : 0; }, [pane.hidden, id]);
  const { count, runs, lit, place, point, read } = useLight({ text, shown, from, pending, target, editor: handle });
  const caret = (e: React.SyntheticEvent) => { if (e.target instanceof HTMLTextAreaElement) read(e.target); };
  return (
    <>
      <section ref={el} className="model" id="model-pane" aria-labelledby="model-h" aria-hidden={pane.hidden || undefined} inert={off}>
        <h2 id="model-h">Model</h2>
        <NameBox key={`name ${id}`} name={name} fixed={example} off={pane.hidden} onName={onName} onDownload={onDownload} />
        <p className="note" id="model-note">Paste or edit an eventline model. {example ? "Your first change makes a copy, kept in this browser." : "It is kept in this browser as you type."}</p>
        <p className="key"><span className="k k--ok" />on a screen <span className="k k--gap" />not covered</p>
        {/* The mock opens a screen by a click on its line; in an editor a click places the caret (spec 081 FR-022). */}
        <button type="button" className="btn show" disabled={pane.hidden || !place?.screen} title={place?.name} onClick={() => onShow(place!.screen!, place!.state!, { line: place!.line })}>
          Show {place?.name ?? "this line's screen"}
        </button>
        {/* The editor says where the caret is for some keys only, so these listen around it. */}
        <div key={id} className={`numbered${large ? " is-plain" : ""}`} onKeyUp={caret} onClick={caret} onFocus={caret} onPointerMove={(e) => { if (e.target instanceof HTMLTextAreaElement) point(lineUnder(e)); }}>
          <ModelLines text={text} count={count} runs={runs} wrote={wrote} />
          <ModelEditor
            text={text}
            readOnly={false}
            names={shown?.model ?? null}
            errorLine={errorLine}
            describedBy="model-note"
            autoFocus={false}
            onFocused={() => {}}
            onType={onType}
            onLeave={() => {}}
            handle={handle}
            lit={lit}
          />
        </div>
      </section>
      {!pane.hidden && !off && <Handle pane={pane} size={size} />}
    </>
  );
}
