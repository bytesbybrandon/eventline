import { useId } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { MAX_INSTANCES, type ComputeTarget, type Runtime, type View } from "@/lib/archline";

interface Props {
  view: View;
  onScale: (service: string, instances: number) => void;
  onReset: (service: string) => void;
  onRuntime: (target: ComputeTarget, on: Runtime) => void;
}

const RUNTIMES: { value: Runtime; label: string }[] = [
  { value: "containers", label: "Containers" },
  { value: "functions", label: "Functions" },
];

export function ServiceScaling({ view, onScale, onReset, onRuntime }: Props) {
  const id = useId();
  if (!view.compute.length) return null;

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2" data-testid="service-scaling">
      <h3 id={`${id}-title`} className="text-sm font-semibold">Runs on</h3>
      <p className="text-xs text-muted-foreground">
        Containers follow the loads in the Load tab until you fix a service's count. Functions scale from zero on their own, with one
        function per command. Serverless in the header makes functions the default; what you choose here are the exceptions.
      </p>
      <ul className="space-y-2">
        {view.compute.map((c) => (
          <li
            key={c.id}
            className="space-y-2 rounded-2xl border bg-card px-3 py-2.5 data-[fixed=true]:border-primary/50"
            data-fixed={c.fixed && c.on === "containers"}
            data-testid={`scale-${c.name}`}
          >
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xs font-semibold">{c.name}</p>
                <p className="text-2xs text-muted-foreground" data-testid="scale-mode">{describe(c)}</p>
              </div>
              <ToggleGroup
                type="single"
                value={c.on}
                onValueChange={(v) => v && onRuntime(c, v as Runtime)}
                aria-label={`What ${c.name} runs on`}
                className="rounded-xl border bg-background p-0.5"
              >
                {RUNTIMES.map((r) => (
                  <ToggleGroupItem
                    key={r.value}
                    value={r.value}
                    aria-label={`Run ${c.name} on ${r.value}`}
                    className={cn(
                      "h-7 rounded-lg px-2 text-2xs font-medium",
                      c.on === r.value
                        ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {r.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            {c.scalable && c.on === "containers" && <InstanceCount target={c} onScale={onScale} onReset={onReset} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function describe(c: ComputeTarget) {
  if (c.on === "functions") return c.max ? `Up to ${c.max} at once` : "Scales on its own";
  if (c.type === "worker") return "Worker";
  if (c.fixed) return "Fixed";
  if (!c.load) return "No load yet";
  return `Sized for ${c.load}${c.ceiling > c.instances ? `, up to ×${c.ceiling} in bursts` : ""}`;
}

function InstanceCount({ target, onScale, onReset }: { target: ComputeTarget } & Pick<Props, "onScale" | "onReset">) {
  const { id, name, instances: n, fixed } = target;
  return (
    <div className="flex items-center gap-1">
      <span className="flex-1 text-2xs text-muted-foreground">Instances</span>
      <Button variant="outline" size="icon" className="h-8 w-8 rounded-xl" disabled={n <= 1} onClick={() => onScale(id, n - 1)} aria-label={`Remove an instance of ${name}`}>
        <Minus className="h-3.5 w-3.5" />
      </Button>
      <span className="w-9 text-center font-mono text-sm font-semibold" aria-label={`${name} instances`} data-testid="scale-count">
        ×{n}
      </span>
      <Button variant="outline" size="icon" className="h-8 w-8 rounded-xl" disabled={n >= MAX_INSTANCES} onClick={() => onScale(id, n + 1)} aria-label={`Add an instance of ${name}`}>
        <Plus className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" disabled={!fixed} onClick={() => onReset(id)} aria-label={`Let ${name} follow its load`} title="Follow the load">
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
