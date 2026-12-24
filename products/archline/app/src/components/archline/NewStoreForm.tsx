import { useId, useState } from "react";
import { AlertCircle, DatabaseZap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ArchDocument, ReadModel, Result, StoreInput, StoreSettings } from "@/lib/archline";
import { StoreFields } from "./StoreFields";

const EMPTY: StoreSettings = { kind: null, shard: null, replicas: 0 };

/** Fields that every one of these read models is looked up by, so a store holding them all can be sharded by one. */
export const commonFields = (readModels: ReadModel[]) =>
  readModels.length ? readModels[0].params.filter((p) => readModels.every((r) => r.params.includes(p))) : [];

interface Props {
  /** Read models that are not in a store yet. */
  free: ReadModel[];
  onCreate: (store: StoreInput) => Result<ArchDocument>;
}

export function NewStoreForm({ free, onCreate }: Props) {
  const id = useId();
  const [label, setLabel] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [settings, setSettings] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);

  const chosen = free.filter((r) => picked.includes(r.key));
  const fields = commonFields(chosen);
  // A shard key picked earlier may not fit the read models picked since.
  const value = settings.shard && !fields.includes(settings.shard) ? { ...settings, shard: null } : settings;

  const toggle = (key: string, on: boolean) => {
    setPicked((p) => (on ? [...p, key] : p.filter((k) => k !== key)));
    setError(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = onCreate({ label, readModels: chosen.map((c) => c.key), ...value });
    if (!r.ok) return setError(r.error!.message);
    setLabel("");
    setPicked([]);
    setSettings(EMPTY);
    setError(null);
  };

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="store-form">
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium">Read models to store together</legend>
        {free.map((r) => (
          <div key={r.key} className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2">
            <Checkbox id={`${id}-${r.key}`} checked={picked.includes(r.key)} onCheckedChange={(v) => toggle(r.key, v === true)} />
            <Label htmlFor={`${id}-${r.key}`} className="flex-1 cursor-pointer font-mono text-xs">{r.label}</Label>
          </div>
        ))}
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-label`}>Store name</Label>
        <Input
          id={`${id}-label`}
          value={label}
          onChange={(e) => {
            setLabel(e.target.value);
            setError(null);
          }}
          placeholder="Timelines"
          maxLength={40}
          className="h-10 rounded-xl bg-card"
          aria-invalid={Boolean(error)}
        />
      </div>
      <StoreFields name="the new store" value={value} onChange={setSettings} defaultKind="Any database" shardFields={fields} />
      {chosen.length > 1 && !fields.length && (
        <p className="text-xs text-muted-foreground">These read models are looked up by different fields, so no shard key fits them all.</p>
      )}
      {error && (
        <p role="alert" className="flex gap-2 rounded-xl border border-destructive/30 bg-[var(--al-error-bg)] px-3 py-2 text-xs text-destructive" data-testid="store-error">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      <Button type="submit" className="h-11 w-full rounded-xl font-semibold" disabled={!chosen.length || !label.trim()}>
        <DatabaseZap className="mr-1.5 h-4 w-4" />
        Create store
      </Button>
    </form>
  );
}
