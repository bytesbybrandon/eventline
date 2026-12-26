import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ModelEditor, type EditorHandle } from "@/components/model/ModelEditor";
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
  /** The example, so that each has its own editor and its own undo. */
  name: string;
  text: string;
  model: unknown;
  errorLine?: number;
  pane: Pane;
  off: boolean;
  onType: (text: string) => void;
  handle: React.Ref<EditorHandle>;
}

/**
 * The model pane and its handle. Hidden, the pane is clipped and out of the tab order but still laid out: with display none or inert,
 * an edit from the coverage panel is lost or damages the browser's undo.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (holds the editor, which runs on every key)
 * - Complexity: O(1) per render, plus the editor's
 * - Cyclomatic Complexity (CC): 4 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 80%
 * - CRAP Score: 4.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function ModelPane({ name, text, model, errorLine, pane, off, onType, handle }: Props) {
  const el = useRef<HTMLElement>(null);
  const size = useRef(() => Math.round(el.current!.getBoundingClientRect().width)).current;
  useEffect(() => { el.current!.querySelector("textarea")!.tabIndex = pane.hidden ? -1 : 0; }, [pane.hidden, name]);
  return (
    <>
      <section ref={el} className="model" id="model-pane" aria-labelledby="model-h" aria-hidden={pane.hidden || undefined} inert={off}>
        <h2 id="model-h">Model</h2>
        <p className="note" id="model-note">Paste or edit an eventline model; frontline reads it as you type.</p>
        <ModelEditor
          key={name}
          text={text}
          readOnly={false}
          names={model}
          errorLine={errorLine}
          describedBy="model-note"
          autoFocus={false}
          onFocused={() => {}}
          onType={onType}
          onLeave={() => {}}
          handle={handle}
        />
      </section>
      {!pane.hidden && !off && <Handle pane={pane} size={size} />}
    </>
  );
}
