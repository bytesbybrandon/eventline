import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { SkipLink } from "@/components/SkipLink";
import { ArchFile } from "@/components/site/ArchFile";
import { DemandSentence } from "@/components/site/DemandSentence";
import { LiveDrawing } from "@/components/site/LiveDrawing";
import { ModelSource } from "@/components/site/ModelSource";
import { PartsList } from "@/components/site/PartsList";
import { PauseButton } from "@/components/site/PauseButton";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SystemPicker } from "@/components/site/SystemPicker";
import { TitleBlock } from "@/components/site/TitleBlock";
import { CALM, designFor, partsOf, type DemandKey, type Demands } from "@/components/site/design";
import { SYSTEMS, type System } from "@/components/site/systems";
import { useAnimatePreference } from "@/hooks/use-animate-preference";
import { useEngine } from "@/hooks/use-engine";
import { metrics, project } from "@/lib/archline";
import { trafficOf } from "@/lib/traffic";

// The opening: the first two demands arrive on their own, and the rest are left for the visitor.
const OPENING: { at: number; key: DemandKey; demands: Demands }[] = [
  { at: 1100, key: "load", demands: { ...CALM, load: 1 } },
  { at: 2700, key: "rush", demands: { ...CALM, load: 1, rush: true } },
];

const Landing = () => {
  const engine = useEngine();
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [moving, setMoving] = useAnimatePreference();
  const [system, setSystem] = useState(SYSTEMS[0]);
  const [demands, setDemands] = useState<Demands>(still ? OPENING[1].demands : CALM);
  const [latest, setLatest] = useState<DemandKey | null>(null);
  const timers = useRef<number[]>([]);
  const changed = useRef(false);

  const { doc, added } = useMemo(() => designFor(engine, system, demands), [engine, system, demands]);
  const view = useMemo(() => project(doc), [doc]);
  const stats = useMemo(() => metrics(doc, view), [doc, view]);
  const parts = useMemo(() => partsOf(view, added), [view, added]);

  useEffect(() => {
    document.title = "archline: architecture that follows from what you ask of it";
  }, []);

  useEffect(() => {
    if (still) return;
    timers.current = OPENING.map(({ at, key, demands: next }) =>
      window.setTimeout(() => {
        setDemands(next);
        setLatest(key);
      }, at),
    );
    return () => timers.current.forEach(clearTimeout);
  }, [still]);

  const change = (key: DemandKey, next: Demands) => {
    timers.current.forEach(clearTimeout);
    changed.current = true;
    setDemands(next);
    setLatest(key);
  };

  // The visitor's demands carry over to the next system. Picking one during the opening skips to its end.
  const pick = (next: System) => {
    timers.current.forEach(clearTimeout);
    if (!changed.current) setDemands(OPENING[1].demands);
    setLatest(null);
    setSystem(next);
  };

  return (
    <div className="al-site min-h-screen overflow-x-clip bg-background">
      <SkipLink target="content" />
      <main>
        <section className="al-sheet al-sheet-grid flex min-h-[calc(100svh-4rem)] flex-col">
          <SiteHeader wide />
          <div id="content" tabIndex={-1} className="al-wrap pt-6 outline-none">
            <SystemPicker system={system} onPick={pick} />
            <h1 className="al-display al-hero-title mt-6">{system.headline}</h1>
            <div className="mt-6 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-end">
              <DemandSentence system={system} demands={demands} onChange={change} />
              <p className="leading-relaxed text-muted-foreground">
                archline draws the architecture that follows from what you ask of it. Every underlined part writes a line of
                text. Change one and watch it redraw.
              </p>
            </div>
          </div>
          <div className="my-auto px-2 py-6 sm:px-4">
            <div className="flex justify-end px-3 sm:px-4">
              <PauseButton moving={moving} onChange={setMoving} />
            </div>
            <LiveDrawing
              key={system.id}
              system={system}
              view={view}
              parts={parts}
              demands={demands}
              traffic={trafficOf(view, stats)}
              moving={moving}
              latest={latest}
            />
          </div>
        </section>

        <PartsList system={system} parts={parts} demands={demands} />
        <ArchFile key={system.id} system={system} />
        <ModelSource system={system} />

        <TitleBlock sheet={system.name} doc={doc} stats={stats} parts={parts.length} />
      </main>

      <div className="al-sheet al-sheet-grid">
        <section aria-labelledby="closing" className="al-wrap py-24 lg:py-40">
          <h2 id="closing" className="al-display al-hero-title">What does yours have to survive?</h2>
          <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-5">
            <Link to="/app" className="al-pencil-button flex h-14 items-center gap-2.5 rounded-xl px-8 text-lg font-semibold">
              Start a drawing
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link to="/docs" className="al-link text-lg">Read the docs</Link>
          </div>
          <p className="mt-10 max-w-md leading-relaxed text-muted-foreground">
            Free, with no account. archline is an early preview: it works today, and it will change.
          </p>
        </section>
        <SiteFooter />
      </div>
    </div>
  );
};

export default Landing;
