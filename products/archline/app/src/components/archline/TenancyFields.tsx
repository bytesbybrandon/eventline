import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TENANCIES, TENANCY_LABELS, type ArchDocument, type Result, type Tenancy, type TenancyModel } from "@/lib/archline";
import { LoadField } from "./LoadField";

const ONE = "one";
const DEFAULT_FIELD = "tenantId";

const HINTS: Record<TenancyModel | typeof ONE, string> = {
  one: "Everyone's data belongs together. Choose a model if separate customers use this system.",
  shared: "Every tenant's rows sit in the same stores, sharded by tenant. Cheapest to run, weakest isolation.",
  "per-tenant": "Every tenant gets its own copy of each store. Strongest isolation, and every migration runs once per tenant.",
  hybrid: "Most tenants share stores, and the ones you name get their own.",
};

export type TenancyInput = { model: TenancyModel | null; field: string; dedicated: string[] };

interface Props {
  value: Tenancy | null;
  onChange: (tenancy: TenancyInput) => Result<ArchDocument>;
}

/** How the data of separate customers is kept apart. */
export function TenancyFields({ value, onChange }: Props) {
  const id = useId();
  const current: TenancyInput = value ?? { model: null, field: DEFAULT_FIELD, dedicated: [] };

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2" data-testid="tenancy">
      <h3 id={`${id}-title`} className="text-sm font-semibold">Tenancy</h3>
      <div className="space-y-2 rounded-2xl border bg-card px-3 py-2.5">
        <Select
          value={value?.model ?? ONE}
          onValueChange={(v) => onChange({ ...current, model: v === ONE ? null : (v as TenancyModel) })}
        >
          <SelectTrigger className="h-9 rounded-xl bg-background text-xs" aria-label="Tenancy">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value={ONE} className="rounded-lg text-xs">One tenant</SelectItem>
            {TENANCIES.map((t) => (
              <SelectItem key={t} value={t} className="rounded-lg text-xs">{TENANCY_LABELS[t]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-2xs leading-snug text-muted-foreground">{HINTS[value?.model ?? ONE]}</p>
        {value && (
          <div className="space-y-1">
            <Label htmlFor={`${id}-field`} className="text-2xs font-medium text-muted-foreground">Tenant key</Label>
            <LoadField id={`${id}-field`} value={value.field} placeholder={DEFAULT_FIELD} onSave={(field) => onChange({ ...current, field })} />
          </div>
        )}
        {value?.model === "hybrid" && (
          <div className="space-y-1">
            <Label htmlFor={`${id}-dedicated`} className="text-2xs font-medium text-muted-foreground">Tenants with their own stores</Label>
            <LoadField
              id={`${id}-dedicated`}
              value={value.dedicated.join(", ")}
              placeholder="Acme, Globex"
              onSave={(names) => onChange({ ...current, dedicated: names.split(",") })}
            />
          </div>
        )}
      </div>
    </section>
  );
}
