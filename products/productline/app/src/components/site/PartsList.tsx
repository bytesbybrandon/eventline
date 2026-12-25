import { REVISIONS, linesFor, loadText, type DemandKey, type Demands, type Part } from "./design";
import { RevTag } from "./RevTag";
import type { System } from "./systems";

const reasonFor = (key: DemandKey, d: Demands, system: System) =>
  ({
    load: `You asked for ${loadText(d)} requests a second.`,
    rush: `You asked it to absorb 10× ${system.writes}.`,
    fast: `You asked it to keep ${system.reads} fast.`,
    zone: "You asked it to survive losing a zone.",
  })[key];

// Actors are listed once as declared and once as written in a command: Fan and fan.
const names = (refs: string[]) => refs.filter((r, i) => refs.findIndex((x) => x.toLowerCase() === r.toLowerCase()) === i).join(", ");

function Reason({ demand, children }: { demand: DemandKey; children: string }) {
  return (
    <span className="flex items-baseline gap-3 text-lg leading-snug">
      <span className="translate-y-0.5 text-2xl"><RevTag letter={REVISIONS[demand]} /></span>
      {children}
    </span>
  );
}

/** What the hero sentence comes down to: the lines it writes, each marked with the demands that shaped it. */
function WrittenLines({ system, demands }: { system: System; demands: Demands }) {
  return (
    <div className="mt-10 max-w-lg rounded-2xl border border-foreground/20 bg-card px-5 py-5">
      <h3 className="font-semibold">What your sentence wrote</h3>
      <ul className="mt-3 space-y-2.5" data-testid="demand-lines">
        {linesFor(system, demands).map((l) => (
          <li key={l.text} className="flex items-baseline justify-between gap-4">
            <code className="min-w-0 break-words font-mono text-sm leading-relaxed">{l.text}</code>
            <span className="flex shrink-0 gap-1 text-lg">
              {l.demands.map((k) => <RevTag key={k} letter={REVISIONS[k]} />)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The drawing's bill of materials: each part with the demand or the piece of the model that put it there. */
export function PartsList({ system, parts, demands }: { system: System; parts: Part[]; demands: Demands }) {
  return (
    <section aria-labelledby="parts" className="al-wrap grid gap-x-16 gap-y-12 py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:py-36">
      <div className="self-start lg:sticky lg:top-24">
        <h2 id="parts" className="al-display text-[clamp(2.5rem,4.6vw,4.5rem)]">Ask any box why it’s there.</h2>
        <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
          This is the parts list for the drawing you just made. Each part answers to something you asked for, or to a name in
          the event model. If nothing needs it, archline doesn’t draw it.
        </p>
        <WrittenLines system={system} demands={demands} />
      </div>
      <ul data-testid="parts-list">
        {parts.map((p) => {
          const demand = demands.load > 0 ? "load" : "zone";
          return (
            <li
              key={p.node.id}
              className="al-fade grid items-baseline gap-x-6 gap-y-1 border-t border-foreground/20 py-5 last:border-b sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            >
              <span className="al-display text-2xl sm:text-3xl">{p.label}</span>
              {p.addedBy ? (
                <Reason demand={p.addedBy}>{reasonFor(p.addedBy, demands, system)}</Reason>
              ) : (
                <span className="min-w-0 space-y-2">
                  <span className="block break-words font-mono text-[0.95rem] leading-relaxed text-muted-foreground">{names(p.node.sourceRefs)}</span>
                  {p.instances > 1 && <Reason demand={demand}>{`${p.instances} copies. ${reasonFor(demand, demands, system)}`}</Reason>}
                  {p.count > p.instances && <Reason demand="rush">{`Up to ${p.count} at the peak. ${reasonFor("rush", demands, system)}`}</Reason>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
