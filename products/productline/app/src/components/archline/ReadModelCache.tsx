import { useEffect, useState } from "react";
import { Globe, Zap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CACHE_ENGINES, CACHE_LABELS, type ArchDocument, type CacheEngine, type CacheInput, type ReadModel } from "@/lib/archline";

const NONE = "none";
const MODEL = "model";

interface Props {
  readModel: ReadModel;
  /** The choice in the architecture text, if any; otherwise the model's annotation applies. */
  chosen?: ArchDocument["caches"][string];
  /** Where it is stored. */
  store?: string;
  onChange: (cache: CacheInput) => boolean;
  /** Its CDN line, if it has one. */
  cdn?: ArchDocument["cdn"][string];
  /** Returns whether the change was accepted. */
  onCdn: (on: boolean, ttl: string | null) => boolean;
}

export function ReadModelCache({ readModel, chosen, store, onChange, cdn, onCdn }: Props) {
  const { key, label, params, cache: hint } = readModel;
  const current = chosen ?? hint;
  const active = current && current.engine !== NONE ? (current as { engine: CacheEngine; ttl: string | null }) : null;
  const currentTtl = active?.ttl ?? "";

  const choose = (v: string) => {
    // Without an annotation there is nothing to turn off, so "no cache" just removes the choice.
    if (v === MODEL || (v === NONE && !hint)) onChange({ readModel: key, engine: null, ttl: null });
    else if (v === NONE) onChange({ readModel: key, engine: NONE, ttl: null });
    else onChange({ readModel: key, engine: v as CacheEngine, ttl: currentTtl || null });
  };

  return (
    <li className="space-y-2 rounded-2xl border bg-card px-3 py-2.5" data-testid={`read-model-${label}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 truncate font-mono text-xs font-semibold">
          {label}
          {params.length > 0 && <span className="font-normal text-muted-foreground">({params.join(", ")})</span>}
        </p>
        <p className="shrink-0 text-2xs text-muted-foreground">{store ? `in ${store}` : "no store of its own"}</p>
      </div>
      <div className="flex items-center gap-2">
        <Zap className="al-kind-cache h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <Select value={chosen?.engine ?? (hint ? MODEL : NONE)} onValueChange={choose}>
          <SelectTrigger className="h-9 min-w-0 flex-1 rounded-xl bg-background text-xs" aria-label={`Cache for ${label}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            {hint && <SelectItem value={MODEL} className="rounded-lg text-xs">{CACHE_LABELS[hint.engine]} (model)</SelectItem>}
            <SelectItem value={NONE} className="rounded-lg text-xs">No cache</SelectItem>
            {CACHE_ENGINES.map((e) => (
              <SelectItem key={e} value={e} className="rounded-lg text-xs">{CACHE_LABELS[e]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {active && (
          <TtlField value={currentTtl} label={`Time to live of ${label} in the cache`} onSave={(ttl) => onChange({ readModel: key, engine: active.engine, ttl })} />
        )}
      </div>
      <div className="flex min-h-9 items-center gap-2">
        <Globe className="al-kind-cdn h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="flex-1 text-xs" aria-hidden="true">CDN</span>
        {cdn && <TtlField value={cdn.ttl ?? ""} label={`Time to live of ${label} in the CDN`} onSave={(ttl) => onCdn(true, ttl)} />}
        <Switch checked={Boolean(cdn)} onCheckedChange={(on) => onCdn(on, on ? "60s" : null)} aria-label={`Serve ${label} from a CDN`} />
      </div>
    </li>
  );
}

/** Saves on Enter or when it loses focus, and goes back to the last value when that is refused. */
function TtlField({ value, label, onSave }: { value: string; label: string; onSave: (ttl: string | null) => boolean }) {
  const [ttl, setTtl] = useState(value);
  useEffect(() => setTtl(value), [value]);
  const save = () => {
    const next = ttl.trim();
    if (next === value || !onSave(next || null)) setTtl(value);
  };
  return (
    <Input
      value={ttl}
      onChange={(e) => setTtl(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      placeholder="ttl"
      aria-label={label}
      className="h-9 w-16 rounded-xl bg-background px-2 text-center font-mono text-xs"
    />
  );
}
