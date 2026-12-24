import { useId } from "react";
import { Label } from "@/components/ui/label";
import type { ArchDocument, Result } from "@/lib/archline";
import { LoadField } from "./LoadField";

export interface SystemGoalsProps {
  doc: ArchDocument;
  /** Each takes the text as typed; empty removes it. */
  onTarget: (target: string) => Result<ArchDocument>;
  onZones: (zones: string) => Result<ArchDocument>;
  onResponseTime: (slo: string) => Result<ArchDocument>;
}

/** What the system promises as a whole. Works without an imported model. */
export function SystemGoals({ doc, onTarget, onZones, onResponseTime }: SystemGoalsProps) {
  const id = useId();
  const fields = [
    {
      key: "target",
      label: "Availability target",
      value: doc.target ? `${doc.target}%` : "",
      placeholder: "e.g. 99.95%",
      onSave: onTarget,
      hint: "Adds health checks. From 99.99% everything runs at least twice, and from 99.999% in two zones.",
    },
    {
      key: "zones",
      label: "Zones",
      value: doc.zones ? String(doc.zones) : "",
      placeholder: "e.g. 3",
      onSave: onZones,
      hint: "Runs an instance in each zone and keeps a copy of every store, so losing one zone doesn't stop it.",
    },
    {
      key: "response-time",
      label: "Response time",
      value: doc.operations.fallback?.slo?.text ?? "",
      placeholder: "e.g. <100ms p99",
      onSave: onResponseTime,
      hint: "For every command and read model without its own. It isn't checked against the design yet.",
    },
  ];

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2" data-testid="system-goals">
      <h3 id={`${id}-title`} className="text-sm font-semibold">Whole system</h3>
      <div className="space-y-3 rounded-2xl border bg-card px-3 py-3">
        {fields.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <Label htmlFor={`${id}-${f.key}`}>{f.label}</Label>
            <LoadField id={`${id}-${f.key}`} value={f.value} placeholder={f.placeholder} onSave={f.onSave} />
            <p className="text-xs text-muted-foreground">{f.hint}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
