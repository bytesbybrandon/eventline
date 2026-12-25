import { Gauge } from "lucide-react";
import type { Metrics } from "@/lib/archline";
import { cn } from "@/lib/utils";

export function MetricsPanel({ stats }: { stats: Metrics }) {
  const rows: { label: string; value: string; on?: boolean }[] = [
    { label: "Target traffic", value: stats.traffic },
    { label: "Response time", value: stats.responseTime ?? "not set" },
    { label: "Availability", value: `${stats.availability}%` },
    { label: "Zones", value: String(stats.zones) },
    { label: "Services (API instances)", value: String(stats.services) },
    { label: "Database replicas", value: String(stats.replicas) },
    { label: "Components", value: String(stats.components) },
    { label: "Cache", value: stats.hasCache ? "yes" : "no", on: stats.hasCache },
    { label: "Queue", value: stats.hasQueue ? "yes" : "no", on: stats.hasQueue },
    { label: "Burst handling", value: stats.burst ?? "none", on: Boolean(stats.burst) },
  ];
  return (
    <section aria-labelledby="metrics-heading" className="space-y-3" data-testid="metrics-panel">
      <h2 id="metrics-heading" className="flex items-center gap-2 text-sm font-semibold">
        <Gauge className="h-4 w-4 text-primary" aria-hidden="true" />
        Metrics
      </h2>
      <dl className="grid grid-cols-2 gap-2">
        {rows.map((r) => (
          <div key={r.label} className="rounded-xl border bg-card px-3 py-2.5">
            <dt className="text-2xs font-medium text-muted-foreground">{r.label}</dt>
            <dd
              className={cn(
                "mt-0.5 font-mono text-base font-semibold",
                r.on === true && "text-added",
                r.on === false && "text-muted-foreground",
              )}
            >
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
