import type { ReactNode } from "react";
import { FileCode2, History } from "lucide-react";
import { changeTitle, type SourceInfo, type TimelineEntry } from "@/lib/archline";
import { cn } from "@/lib/utils";

interface Props {
  /** Oldest first; shown newest first. */
  timeline: TimelineEntry[];
  sources: SourceInfo[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

function timeOf(at: string) {
  const date = new Date(at);
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
}

export function Timeline({ timeline, sources, selectedId, onSelect }: Props) {
  return (
    <section aria-labelledby="timeline-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="timeline-heading" className="flex items-center gap-2 text-sm font-semibold">
          <History className="h-4 w-4 text-primary" aria-hidden="true" />
          Timeline
        </h2>
        {selectedId !== null && (
          <button className="text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={() => onSelect(null)}>
            Clear highlight
          </button>
        )}
      </div>

      {timeline.length === 0 ? (
        <p className="rounded-xl border border-dashed px-3 py-4 text-sm text-muted-foreground">
          No changes yet. Each change you make to the design is listed here, with what it did to the diagram.
        </p>
      ) : (
        <ol className="space-y-2" data-testid="timeline" aria-label="Changes, newest first">
          {timeline
            .map((entry, i) => (
              <li key={entry.id}>
                <Entry entry={entry} index={i} active={selectedId === entry.id} onSelect={onSelect} />
              </li>
            ))
            .reverse()}
        </ol>
      )}

      <div className="flex items-start gap-2 rounded-xl border bg-card px-3 py-2 text-xs text-muted-foreground">
        <FileCode2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {sources.length ? (
          <span>
            Started from the {sources[0].kind} model <span className="font-mono font-medium text-foreground">{sources[0].name}</span>
          </span>
        ) : (
          <span>Started from the baseline: a client, one API and one data store.</span>
        )}
      </div>
    </section>
  );
}

interface EntryProps {
  entry: TimelineEntry;
  index: number;
  active: boolean;
  onSelect: (id: string | null) => void;
}

function Entry({ entry, index, active, onSelect }: EntryProps) {
  const { lines, changes: c } = entry;
  const links = [
    ...(c.edgesAdded ? [`+${c.edgesAdded}`] : []),
    ...(c.edgesRemoved ? [`−${c.edgesRemoved}`] : []),
    ...(c.edgesChanged ? [`${c.edgesChanged} changed`] : []),
  ];
  const added = [...c.nodesAdded.map((n) => n.label), ...c.groupsAdded];
  const removed = [...c.nodesRemoved, ...c.groupsRemoved];
  const nothing = !added.length && !removed.length && !c.nodesChanged.length && !links.length;

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onSelect(active ? null : entry.id)}
      className={cn(
        "w-full rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active && "border-added bg-added-bg",
      )}
      data-testid={`timeline-entry-${index}`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{changeTitle(entry.name)}</span>
        <time dateTime={entry.at} className="shrink-0 font-mono text-2xs text-muted-foreground">
          {timeOf(entry.at)}
        </time>
      </span>
      {entry.summary && <span className="mt-1 block text-sm text-foreground/90">{entry.summary}</span>}
      {(lines.added.length > 0 || lines.removed.length > 0) && (
        <span className="mt-2 block space-y-0.5 rounded-lg border bg-background px-2 py-1.5 font-mono text-2xs leading-relaxed">
          {lines.removed.map((l, k) => (
            <TextLine key={`r-${k}`} sign="−" hint="Removed" className="text-destructive">{l}</TextLine>
          ))}
          {lines.added.map((l, k) => (
            <TextLine key={`a-${k}`} sign="+" hint="Added" className="text-added">{l}</TextLine>
          ))}
        </span>
      )}
      <span className="mt-2 flex flex-wrap gap-1">
        {added.map((label, k) => (
          <Chip key={`a-${k}`} tone="added">+ {label}</Chip>
        ))}
        {c.nodesChanged.map((n) => (
          <Chip key={n.id} tone="neutral">{n.from} → {n.to}</Chip>
        ))}
        {removed.map((label, k) => (
          <Chip key={`r-${k}`} tone="removed">− {label}</Chip>
        ))}
        {links.length > 0 && <Chip tone="neutral">links: {links.join(", ")}</Chip>}
        {nothing && <Chip tone="neutral">diagram unchanged</Chip>}
      </span>
    </button>
  );
}

function TextLine({ sign, hint, className, children }: { sign: string; hint: string; className: string; children: string }) {
  return (
    <span className={cn("flex gap-1.5", className)}>
      <span aria-hidden="true">{sign}</span>
      <span className="sr-only">{hint}: </span>
      <span className="min-w-0 break-words">{children}</span>
    </span>
  );
}

function Chip({ tone, children }: { tone: "added" | "removed" | "neutral"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 font-mono text-2xs",
        tone === "added" && "border-added/40 bg-added-bg text-added",
        tone === "removed" && "border-destructive/30 bg-[var(--al-error-bg)] text-destructive",
        tone === "neutral" && "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}
