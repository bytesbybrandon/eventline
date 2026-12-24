import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MAX_REPLICAS, STORE_KINDS, STORE_KIND_LABELS, type StoreKind, type StoreSettings } from "@/lib/archline";

const DEFAULT = "default";
const NONE = "none";
const MODEL = "model";

interface Props {
  /** The store's name, for accessible labels. */
  name: string;
  value: StoreSettings;
  onChange: (value: StoreSettings) => void;
  /** What the store is when no kind is chosen. */
  defaultKind: string;
  /** Fields it can be sharded by. */
  shardFields: string[];
  /** The shard key from the eventline model or the tenancy, used until another is chosen. */
  shardHint?: string | null;
  /** Where that key comes from. */
  shardHintFrom?: "model" | "tenancy";
}

/** Kind, shard key and replicas of one store. */
export function StoreFields({ name, value, onChange, defaultKind, shardFields, shardHint, shardHintFrom = "model" }: Props) {
  const shard = value.shard ?? (shardHint ? MODEL : NONE);
  const fields = [...new Set([...shardFields, ...(value.shard && value.shard !== NONE ? [value.shard] : [])])];
  const setShard = (v: string) => onChange({ ...value, shard: v === MODEL || (v === NONE && !shardHint) ? null : v });

  return (
    <div className="grid grid-cols-2 gap-2">
      <Field label="Kind">
        <Select value={value.kind ?? DEFAULT} onValueChange={(v) => onChange({ ...value, kind: v === DEFAULT ? null : (v as StoreKind) })}>
          <SelectTrigger className="h-9 rounded-xl bg-background text-xs" aria-label={`Kind of ${name}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value={DEFAULT} className="rounded-lg text-xs">{defaultKind}</SelectItem>
            {STORE_KINDS.map((k) => (
              <SelectItem key={k} value={k} className="rounded-lg text-xs">{STORE_KIND_LABELS[k]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Shard key">
        <Select value={shard} onValueChange={setShard}>
          <SelectTrigger className="h-9 rounded-xl bg-background text-xs" aria-label={`Shard key of ${name}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            {shardHint && <SelectItem value={MODEL} className="rounded-lg text-xs">{shardHint} ({shardHintFrom})</SelectItem>}
            <SelectItem value={NONE} className="rounded-lg text-xs">Not sharded</SelectItem>
            {fields.map((f) => (
              <SelectItem key={f} value={f} className="rounded-lg font-mono text-xs">{f}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="col-span-2 flex items-center gap-1">
        <span className="flex-1 text-2xs font-medium text-muted-foreground">Replicas</span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-xl"
          disabled={value.replicas <= 0}
          onClick={() => onChange({ ...value, replicas: value.replicas - 1 })}
          aria-label={`Remove a replica of ${name}`}
        >
          <Minus className="h-3.5 w-3.5" />
        </Button>
        <span className="w-9 text-center font-mono text-sm font-semibold" aria-label={`${name} replicas`}>{value.replicas}</span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-xl"
          disabled={value.replicas >= MAX_REPLICAS}
          onClick={() => onChange({ ...value, replicas: value.replicas + 1 })}
          aria-label={`Add a replica of ${name}`}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <span className="block text-2xs font-medium text-muted-foreground" aria-hidden="true">{label}</span>
      {children}
    </div>
  );
}
