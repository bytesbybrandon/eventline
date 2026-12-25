import { Box, MapPin, X } from "lucide-react";
import { styleLabel, type View } from "@/lib/archline";
import { cn } from "@/lib/utils";

interface Props {
  view: View;
  selectedRef: string | null;
  highlight: { tone: "added" | "trace"; text: string } | null;
  onSelectRef: (ref: string | null) => void;
  onClearHighlight: () => void;
  addedGroups: Set<string>;
}

export function CanvasHeader({ view, selectedRef, highlight, onSelectRef, onClearHighlight, addedGroups }: Props) {
  const zones = view.groups.filter((g) => g.kind === "zone");
  const boundaries = view.groups.filter((g) => g.kind === "boundary");
  const source = view.sources[0];

  return (
    <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1.5 border-b bg-card/70 px-3 py-2 text-xs sm:px-4">
      <span className="font-mono font-semibold text-foreground" data-testid="source-name">
        {source ? source.name : "baseline"}
      </span>
      <span className="text-muted-foreground" data-testid="style-label">{styleLabel(view)}</span>

      {zones.length > 0 && (
        <span className="flex flex-wrap items-center gap-1" aria-label="Availability zones">
          <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          {zones.map((z) => (
            <span
              key={z.id}
              className={cn(
                "rounded-full border border-dashed border-primary/50 px-2 py-0.5 font-mono text-primary",
                addedGroups.has(z.label) && "border-solid border-added bg-added-bg text-added",
              )}
            >
              {z.label}
            </span>
          ))}
        </span>
      )}

      {boundaries.length > 0 && (
        <span className="flex flex-wrap items-center gap-1" aria-label="eventline boundaries">
          <Box className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          {boundaries.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={selectedRef === b.label}
              onClick={() => onSelectRef(selectedRef === b.label ? null : b.label)}
              className={cn(
                "rounded-full border px-2 py-0.5 font-mono transition-colors hover:border-trace/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selectedRef === b.label ? "border-trace bg-trace-bg text-trace" : "bg-background",
              )}
              title="Highlight the nodes that stand for this boundary"
            >
              {b.label}
            </button>
          ))}
        </span>
      )}

      {highlight && (
        <span
          className={cn(
            "ml-auto flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium",
            highlight.tone === "added" ? "border-added/50 bg-added-bg text-added" : "border-trace/50 bg-trace-bg text-trace",
          )}
          data-testid="highlight-banner"
        >
          {highlight.text}
          <button type="button" onClick={onClearHighlight} aria-label="Clear highlight" className="rounded-full p-0.5 hover:bg-background/60">
            <X className="h-3 w-3" />
          </button>
        </span>
      )}
    </div>
  );
}
