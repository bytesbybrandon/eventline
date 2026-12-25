import { useId } from "react";
import { Activity } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  CONSISTENCIES,
  DEFAULT_LOAD,
  GATEWAY_CAPACITY,
  INSTANCE_RPS,
  READ_NODE_RPS,
  type ArchDocument,
  type Consistency,
  type FailureInput,
  type Operation,
  type OperationInput,
  type Result,
  type View,
} from "@/lib/archline";
import { FailureFields } from "./FailureFields";
import { LoadField } from "./LoadField";
import { SystemGoals, type SystemGoalsProps } from "./SystemGoals";

const UNSET = "unset";
const CONSISTENCY_TEXT: Record<Consistency, string> = {
  "PA/EL": "stay available, may lag",
  "PC/EL": "fast, refuses when split",
  "PA/EC": "latest, lags when split",
  "PC/EC": "always the latest",
};
const SECTIONS = [
  { kind: "C", title: "Commands" },
  { kind: "Q", title: "Read models" },
  { kind: "S", title: "Streams" },
] as const;

interface Props extends SystemGoalsProps {
  view: View;
  onDefault: (scale: string) => Result<ArchDocument>;
  onOperation: (operation: OperationInput) => Result<ArchDocument>;
  onFailure: (failure: FailureInput) => Result<ArchDocument>;
  /** The number of tries as typed; empty for no dead-letter queue. */
  onDeadLetter: (after: string) => Result<ArchDocument>;
}

export function LoadPanel({ doc, view, onDefault, onOperation, onFailure, onDeadLetter, ...goals }: Props) {
  const id = useId();

  if (!view.operations.length) {
    return (
      <div className="space-y-6">
        <SystemGoals doc={doc} {...goals} />
        <div className="space-y-2 rounded-2xl border border-dashed bg-card px-4 py-5 text-sm text-muted-foreground" data-testid="load-empty">
          <Activity className="h-6 w-6 text-primary" aria-hidden="true" />
          <p>Import an eventline model to give each command and read model its own load.</p>
        </div>
      </div>
    );
  }

  const fallback = doc.operations.fallback?.scale?.text ?? "";
  const defaulted = view.operations.filter((o) => o.source === "default").length;

  return (
    <div className="space-y-6" data-testid="load-panel">
      <SystemGoals doc={doc} {...goals} />

      <p className="text-sm text-muted-foreground">
        How much traffic each operation gets. Once one has a load, the design is sized from these numbers. Written to the
        architecture text.
      </p>

      <section className="space-y-1.5 rounded-2xl border bg-card px-3 py-3">
        <Label htmlFor={`${id}-default`}>Default load</Label>
        <LoadField id={`${id}-default`} value={fallback} placeholder={DEFAULT_LOAD} onSave={onDefault} />
        <p className="text-xs text-muted-foreground" data-testid="load-default-count">
          {view.sized
            ? defaulted
              ? `${defaulted} of ${view.operations.length} operations use it.`
              : "Every operation has its own load."
            : "Used by every operation without its own load."}
        </p>
      </section>

      {SECTIONS.map(({ kind, title }) => {
        const operations = view.operations.filter((o) => o.kind === kind);
        if (!operations.length) return null;
        return (
          <section key={kind} aria-labelledby={`${id}-${kind}`} className="space-y-2">
            <h3 id={`${id}-${kind}`} className="text-sm font-semibold">{title}</h3>
            <ul className="space-y-2">
              {operations.map((o) => (
                <OperationRow key={o.name} operation={o} onOperation={onOperation} onFailure={onFailure} />
              ))}
            </ul>
          </section>
        );
      })}

      <section className="space-y-1.5 rounded-2xl border bg-card px-3 py-3">
        <Label htmlFor={`${id}-dead-letter`}>Dead-letter queue after</Label>
        <LoadField id={`${id}-dead-letter`} value={doc.deadLetter ? String(doc.deadLetter.after) : ""} placeholder="tries, e.g. 5" onSave={onDeadLetter} />
        <p className="text-xs text-muted-foreground">
          Where workers put a message that keeps failing, so it can't block the ones behind it. Empty for none.
        </p>
      </section>

      <p className="border-t pt-3 text-xs text-muted-foreground">
        Rough sizing assumes one node handles {INSTANCE_RPS.toLocaleString()} rps as a service,{" "}
        {GATEWAY_CAPACITY.toLocaleString()} rps as a gateway and {READ_NODE_RPS.toLocaleString()} rps as a read store. Measure
        before you buy.
      </p>
    </div>
  );
}

function OperationRow({ operation: o, onOperation, onFailure }: { operation: Operation } & Pick<Props, "onOperation" | "onFailure">) {
  const own = o.source === "line" ? o.scale.text : "";
  const save = (scale: string, consistency: Consistency | null) =>
    onOperation({ kind: o.kind as "C" | "Q", operation: o.name, scale, consistency });
  // Failure options have fields of their own below.
  const extras = [o.slo && `${o.slo.text}${o.slo.inherited ? " (default)" : ""}`, ...o.options.filter((x) => x.name === "cache" || x.name === "idempotent" || o.kind === "S").map((x) => (x.args ? `${x.name}(${x.args})` : x.name))].filter(Boolean);

  return (
    <li className="space-y-2 rounded-2xl border bg-card px-3 py-2.5" data-testid={`load-${o.name}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 truncate font-mono text-xs font-semibold">{o.name}</p>
        {o.source && (
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-2xs font-medium",
              o.source === "default" ? "bg-[var(--al-trace-bg)] text-[var(--al-trace)]" : "bg-[var(--al-added-bg)] text-[var(--al-added)]",
            )}
            data-testid="load-source"
          >
            {o.source === "default" ? "Default" : "Own load"}
          </span>
        )}
      </div>
      {o.kind === "S" ? (
        <p className="font-mono text-xs">{o.scale.text}</p>
      ) : (
        <div className="grid grid-cols-2 items-start gap-2">
          <LoadField
            value={own}
            placeholder={o.source ? o.scale.text : "e.g. 2k rps"}
            label={`Load of ${o.name}`}
            onSave={(scale) => save(scale, o.consistency)}
          />
          <Select value={o.consistency ?? UNSET} onValueChange={(v) => save(own, v === UNSET ? null : (v as Consistency))}>
            <SelectTrigger className="h-9 rounded-xl bg-background text-xs" aria-label={`Consistency of ${o.name}`}>
              {/* The trigger shows the short form; the list explains it. */}
              <SelectValue>{o.consistency ?? "Consistency"}</SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value={UNSET} className="rounded-lg text-xs">Not decided</SelectItem>
              {CONSISTENCIES.map((c) => (
                <SelectItem key={c} value={c} className="rounded-lg text-xs">
                  <span className="font-mono">{c}</span> {CONSISTENCY_TEXT[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {extras.length > 0 && <p className="break-words font-mono text-2xs text-muted-foreground">{extras.join(" · ")}</p>}
      {o.kind !== "S" && <FailureFields operation={o} onChange={onFailure} />}
    </li>
  );
}
