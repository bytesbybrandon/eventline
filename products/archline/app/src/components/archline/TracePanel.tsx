import { ArrowLeft, ArrowRight, Crosshair, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KIND_LABELS, type View } from "@/lib/archline";
import { kindIcon } from "./KindIcon";
import { cn } from "@/lib/utils";

interface Props {
  view: View;
  selectedNodeId: string | null;
  selectedRef: string | null;
  tracedIds: Set<string>;
  addedIds: Set<string>;
  onSelectNode: (id: string | null) => void;
  onSelectRef: (ref: string | null) => void;
  onClear: () => void;
}

export function TracePanel({ view, selectedNodeId, selectedRef, tracedIds, addedIds, onSelectNode, onSelectRef, onClear }: Props) {
  const node = view.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const labelOf = (id: string) => view.nodes.find((n) => n.id === id)?.label ?? id;
  const outgoing = node ? view.edges.filter((e) => e.from === node.id) : [];
  const incoming = node ? view.edges.filter((e) => e.to === node.id) : [];
  const hasSelection = Boolean(node || selectedRef);

  return (
    <div className="space-y-5" data-testid="trace-panel">
      <section aria-labelledby="trace-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="trace-heading" className="flex items-center gap-2 text-sm font-semibold">
            <Crosshair className="h-4 w-4 text-primary" aria-hidden="true" />
            Trace
          </h2>
          {hasSelection && (
            <Button variant="ghost" size="sm" className="h-7 rounded-lg px-2 text-xs" onClick={onClear} data-testid="clear-selection">
              <X className="mr-1 h-3.5 w-3.5" />
              Clear selection
            </Button>
          )}
        </div>

        {!node && !selectedRef && (
          <p className="rounded-xl border border-dashed px-3 py-4 text-sm text-muted-foreground">
            Select a node in the diagram or the list below to see what it stands for.
          </p>
        )}

        {node && (
          <div className="space-y-3 rounded-2xl border bg-card p-4" data-testid="node-details">
            <div className="flex items-start gap-3">
              <KindBadge kind={node.kind} />
              <div className="min-w-0">
                <p className="break-words font-mono text-sm font-semibold">{node.label}</p>
                <p className="text-xs text-muted-foreground">{node.detail ?? KIND_LABELS[node.kind] ?? node.kind}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stands for</h3>
              {node.sourceRefs.length ? (
                <ul className="flex flex-wrap gap-1.5" aria-label="eventline names">
                  {node.sourceRefs.map((ref) => (
                    <li key={ref}>
                      <button
                        type="button"
                        aria-pressed={selectedRef === ref}
                        onClick={() => onSelectRef(selectedRef === ref ? null : ref)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          selectedRef === ref
                            ? "border-trace bg-trace-bg text-trace"
                            : "bg-background hover:border-trace/60 hover:text-trace",
                        )}
                      >
                        {ref}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No eventline names. This node comes from the baseline or the architecture text.
                </p>
              )}
            </div>

            {(outgoing.length > 0 || incoming.length > 0) && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Connections</h3>
                <ul className="space-y-1 text-xs">
                  {outgoing.map((e) => (
                    <li key={e.id} className="flex gap-1.5">
                      <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <span className="text-muted-foreground">{e.pull ? "pulled by" : "pushes to"} </span>
                        <span className="font-medium">{labelOf(e.to)}</span>
                        <span className="ml-1 break-words font-mono text-muted-foreground">{e.label}</span>
                        <Guards guards={e.guards} />
                      </span>
                    </li>
                  ))}
                  {incoming.map((e) => (
                    <li key={e.id} className="flex gap-1.5">
                      <ArrowLeft className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span>
                        <span className="text-muted-foreground">{e.pull ? "pulls from" : "pushed by"} </span>
                        <span className="font-medium">{labelOf(e.from)}</span>
                        <span className="ml-1 break-words font-mono text-muted-foreground">{e.label}</span>
                        <Guards guards={e.guards} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {selectedRef && (
          <p className="rounded-xl border border-trace/40 bg-trace-bg px-3 py-2 text-sm text-trace" role="status" data-testid="ref-status">
            <span className="font-mono font-semibold">{selectedRef}</span> is represented by {tracedIds.size} node
            {tracedIds.size === 1 ? "" : "s"}, highlighted below and in the diagram.
          </p>
        )}
      </section>

      <section aria-labelledby="nodes-heading" className="space-y-2">
        <h2 id="nodes-heading" className="text-sm font-semibold">
          Nodes <span className="font-normal text-muted-foreground">({view.nodes.length})</span>
        </h2>
        <ul className="space-y-1" data-testid="node-list">
          {view.nodes.map((n) => {
            const Icon = kindIcon(n.kind);
            const selected = n.id === selectedNodeId;
            const traced = tracedIds.has(n.id);
            const added = addedIds.has(n.id);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectNode(selected ? null : n.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected && "border-primary bg-accent",
                    traced && "border-trace/50 bg-trace-bg",
                    added && "border-added/50 bg-added-bg",
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0", `al-kind-${n.kind}`)} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs font-medium">{n.label}</span>
                  <span className="shrink-0 text-2xs text-muted-foreground">{KIND_LABELS[n.kind] ?? n.kind}</span>
                  {traced && <span className="sr-only">{selectedRef ? `(stands for ${selectedRef})` : "(part of the workflow)"}</span>}
                  {added && <span className="sr-only">(changed by the selected timeline entry)</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/** What happens when a call fails. */
function Guards({ guards }: { guards?: string[] }) {
  return guards?.map((g) => <span key={g} className="mt-0.5 block text-foreground">{g}</span>);
}

function KindBadge({ kind }: { kind: View["nodes"][number]["kind"] }) {
  const Icon = kindIcon(kind);
  return (
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-background", `al-kind-${kind}`)}>
      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
    </span>
  );
}
