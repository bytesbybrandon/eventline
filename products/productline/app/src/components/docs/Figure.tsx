import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Drawing } from "@/components/site/Drawing";
import { PauseButton } from "@/components/site/PauseButton";
import { stackCopies, withLines } from "@/components/site/design";
import { useAnimatePreference } from "@/hooks/use-animate-preference";
import { useEngine } from "@/hooks/use-engine";
import { useAppLink } from "@/hooks/use-share-links";
import { importEventline, project } from "@/lib/archline";

interface Props {
  /** An eventline model, and what to call it. */
  model: string;
  name: string;
  /** The .arch lines added to it. Keep the array outside the component, so the drawing isn't made again. */
  lines?: string[];
  /** The letter that marks what the lines changed. */
  rev?: string;
  /** Shows which way things move along each line. */
  flow?: boolean;
  children: ReactNode;
}

/** A drawing in the docs, made by the engine from the model and the lines the text is about. */
export function Figure({ model, name, lines, rev, flow, children }: Props) {
  const [moving, setMoving] = useAnimatePreference();
  const engine = useEngine();
  const doc = useMemo(() => {
    const base = engine.importDraft(engine.initialState(), importEventline(model, name).value!).value!;
    return lines ? withLines(engine, base, lines) : base;
  }, [engine, model, name, lines]);
  const link = useAppLink(doc);
  const view = useMemo(() => project(doc), [doc]);
  const parts = useMemo(() => {
    const added = new Set(view.timeline.flatMap((t) => t.changes.nodesAdded.map((n) => n.id)));
    return stackCopies(view).map((p) => {
      const mark = added.has(p.node.id) || p.count > 1 ? rev ?? null : null;
      return { ...p, rev: mark, clouded: mark !== null };
    });
  }, [view, rev]);

  return (
    <figure className="al-sheet al-sheet-grid mt-8 overflow-hidden rounded-2xl">
      <div tabIndex={0} role="group" aria-label={`Drawing of ${name}`} className="overflow-x-auto p-2 -outline-offset-2 sm:p-4">
        <div className="mx-auto max-w-drawing md:min-w-drawing">
          <Drawing
            label={`${name}: ${parts.map((p) => p.label).join(", ")}.`}
            parts={parts}
            edges={view.edges}
            dotsOn={() => (flow ? 2 : 0)}
            moving={moving}
            compact
            testId="doc-drawing"
          />
        </div>
      </div>
      <figcaption className="flex flex-col gap-3 border-t border-foreground/30 bg-background px-5 py-4 leading-relaxed sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <span className="max-w-2xl">{children}</span>
        <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3">
          {flow && <PauseButton moving={moving} onChange={setMoving} />}
          <Link to={link} className="al-link flex items-center gap-2">
            Open this design
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </figcaption>
    </figure>
  );
}
