import { useId, useState } from "react";
import { AlertCircle, Boxes, Database, Info, Link2, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { ArchDocument, DraftService, Result, Share } from "@/lib/archline";

const SHARE_TEXT: Record<Share, { title: string; detail: string }> = {
  store: { title: "Share one store", detail: "Separate services, one database or event store." },
  deployment: { title: "Deploy together", detail: "One service with one store." },
};

interface Props {
  doc: ArchDocument;
  onGroup: (grouping: { label: string; services: string[]; share: Share }) => Result<ArchDocument>;
  onUngroup: (groupId: string) => void;
}

export function ServicesPanel({ doc, onGroup, onUngroup }: Props) {
  const id = useId();
  const [label, setLabel] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [share, setShare] = useState<Share>("store");
  const [error, setError] = useState<string | null>(null);

  const services = (doc.draft?.services as DraftService[] | undefined) ?? [];
  const nameOf = new Map(services.map((s) => [s.key, s.label]));
  const grouped = new Set(doc.groupings.flatMap((g) => g.services));
  const free = services.filter((s) => !grouped.has(s.key));
  const chosen = picked.filter((k) => free.some((s) => s.key === k));

  const toggle = (key: string, on: boolean) => {
    setPicked((p) => (on ? [...p, key] : p.filter((k) => k !== key)));
    setError(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = onGroup({ label, services: chosen, share });
    if (!r.ok) return setError(r.error!.message);
    setLabel("");
    setPicked([]);
    setError(null);
  };

  if (!services.length) {
    return (
      <div className="space-y-2 rounded-2xl border border-dashed bg-card px-4 py-5 text-sm text-muted-foreground" data-testid="services-empty">
        <Boxes className="h-6 w-6 text-primary" aria-hidden="true" />
        <p>
          Import an eventline model with <span className="font-mono">context</span> or <span className="font-mono">boundary</span>{" "}
          statements. Each becomes a microservice that you can group here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="services-panel">
      <p className="text-sm text-muted-foreground">
        Each service gets its own store by default. Group services when they share a database, or ship as one
        deployable. Groupings are written to the architecture text (the Arch tab) as group and unit lines, not to the
        eventline text.
      </p>

      {doc.topology === "monolith" && (
        <p className="flex gap-2 rounded-xl border border-primary/30 bg-accent/50 px-3 py-2 text-sm text-accent-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Groupings shape split topologies. Switch to Microservices or Serverless in the header to see them.
        </p>
      )}

      <form onSubmit={submit} className="space-y-4" data-testid="grouping-form">
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-medium">Services</legend>
          {free.length < 2 && <p className="text-xs text-muted-foreground">Fewer than two services are left to group.</p>}
          {free.map((s) => (
            <div key={s.key} className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2">
              <Checkbox
                id={`${id}-${s.key}`}
                checked={chosen.includes(s.key)}
                onCheckedChange={(v) => toggle(s.key, v === true)}
              />
              <Label htmlFor={`${id}-${s.key}`} className="flex-1 cursor-pointer font-mono text-xs">
                {s.label}
              </Label>
            </div>
          ))}
        </fieldset>

        <RadioGroup value={share} onValueChange={(v) => setShare(v as Share)} className="grid gap-2" aria-label="How they are grouped">
          {(Object.keys(SHARE_TEXT) as Share[]).map((s) => (
            <Label
              key={s}
              htmlFor={`${id}-share-${s}`}
              className="flex cursor-pointer items-start gap-3 rounded-xl border bg-card px-3 py-2.5 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/40"
            >
              <RadioGroupItem id={`${id}-share-${s}`} value={s} className="mt-0.5" />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium">{SHARE_TEXT[s].title}</span>
                <span className="block text-xs font-normal text-muted-foreground">{SHARE_TEXT[s].detail}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-label`}>Grouping name</Label>
          <Input
            id={`${id}-label`}
            value={label}
            onChange={(e) => { setLabel(e.target.value); setError(null); }}
            placeholder="Social"
            maxLength={40}
            className="h-10 rounded-xl bg-card"
            aria-invalid={Boolean(error)}
          />
        </div>

        {error && (
          <div role="alert" className="flex gap-2 rounded-xl border border-destructive/30 bg-[var(--al-error-bg)] px-3 py-2 text-sm text-destructive" data-testid="grouping-error">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-mono text-xs">{error}</span>
          </div>
        )}

        <Button type="submit" className="h-11 w-full rounded-xl font-semibold" disabled={chosen.length < 2 || !label.trim()}>
          <Link2 className="mr-1.5 h-4 w-4" />
          Group services
        </Button>
      </form>

      <section aria-labelledby={`${id}-groupings`} className="space-y-2">
        <h3 id={`${id}-groupings`} className="text-sm font-semibold">Groupings</h3>
        {doc.groupings.length === 0 && <p className="text-xs text-muted-foreground">None yet. Every service has its own store.</p>}
        <ul className="space-y-2">
          {doc.groupings.map((g) => {
            const Icon = g.share === "store" ? Database : Boxes;
            const present = g.services.filter((k) => nameOf.has(k));
            return (
              <li key={g.id} className="rounded-2xl border bg-card px-3 py-2.5" data-testid="grouping">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                      {g.label}
                    </p>
                    <p className="text-xs text-muted-foreground">{SHARE_TEXT[g.share].title}</p>
                  </div>
                  <Button variant="ghost" size="sm" className="h-8 rounded-xl text-xs" onClick={() => onUngroup(g.id)} aria-label={`Ungroup ${g.label}`}>
                    <Unlink className="mr-1 h-3.5 w-3.5" />
                    Ungroup
                  </Button>
                </div>
                <p className="mt-1.5 font-mono text-2xs text-foreground">
                  {g.services.map((k) => nameOf.get(k) ?? `${k.replace(/^el:microservice:/, "")} (not in model)`).join(" · ")}
                </p>
                {present.length < 2 && (
                  <p className="mt-1 text-xs text-muted-foreground">Inactive: the model has fewer than two of these services.</p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
