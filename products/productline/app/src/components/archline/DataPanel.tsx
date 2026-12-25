import { useId } from "react";
import { Database, Eye, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  readModelsOf,
  type ArchDocument,
  type CacheInput,
  type ReadStore,
  type Result,
  type StoreInput,
  type StoreSettings,
  type View,
} from "@/lib/archline";
import { commonFields } from "./common-fields";
import { NewStoreForm } from "./NewStoreForm";
import { ReadModelCache } from "./ReadModelCache";
import { StoreFields } from "./StoreFields";
import { RelayField } from "./RelayField";
import { TenancyFields, type TenancyInput } from "./TenancyFields";

const UNSET: StoreSettings = { kind: null, shard: null, replicas: 0 };

interface Props {
  doc: ArchDocument;
  view: View;
  onCreateStore: (store: StoreInput) => Result<ArchDocument>;
  onChangeStore: (store: StoreInput) => void;
  onRemoveStore: (store: ReadStore) => void;
  onChangePrimary: (name: string, primary: StoreSettings & { target: string }) => void;
  /** Returns whether the change was accepted. */
  onChangeCache: (cache: CacheInput) => boolean;
  /** Returns whether the change was accepted. */
  onChangeCdn: (readModel: string, on: boolean, ttl: string | null) => boolean;
  onChangeTenancy: (tenancy: TenancyInput) => Result<ArchDocument>;
}

export function DataPanel({ doc, view, onCreateStore, onChangeStore, onRemoveStore, onChangePrimary, onChangeCache, onChangeCdn, onChangeTenancy }: Props) {
  const id = useId();
  const readModels = readModelsOf(doc.draft);
  const byKey = new Map(readModels.map((r) => [r.key, r]));
  const storeOf = (key: string) => doc.stores.find((s) => s.readModels.includes(key));
  const free = readModels.filter((r) => !storeOf(r.key));
  // Stores tenants share are sharded by tenant unless they say otherwise.
  const tenantShard = doc.tenancy && doc.tenancy.model !== "per-tenant" ? doc.tenancy.field : null;
  const primaries = view.nodes.filter((n) => n.role === "store");

  return (
    <div className="space-y-6" data-testid="data-panel">
      <p className="text-sm text-muted-foreground">
        Where data lives. Shard keys and caches start from the eventline model (@arch.shard and @arch.cache). What you change
        here is written to the architecture text, which wins over the model.
      </p>

      <TenancyFields value={doc.tenancy} onChange={onChangeTenancy} />

      <section aria-labelledby={`${id}-read-models`} className="space-y-2">
        <h3 id={`${id}-read-models`} className="text-sm font-semibold">Read models</h3>
        {readModels.length ? (
          <ul className="space-y-2">
            {readModels.map((r) => (
              <ReadModelCache
                key={r.key}
                readModel={r}
                chosen={doc.caches[r.key]}
                store={storeOf(r.key)?.label}
                onChange={onChangeCache}
                cdn={doc.cdn[r.key]}
                onCdn={(on, ttl) => onChangeCdn(r.key, on, ttl)}
              />
            ))}
          </ul>
        ) : (
          <div className="space-y-2 rounded-2xl border border-dashed bg-card px-4 py-5 text-sm text-muted-foreground" data-testid="data-empty">
            <Eye className="h-6 w-6 text-primary" aria-hidden="true" />
            <p>
              Import an eventline model with <span className="font-mono">readmodel</span> statements to cache them and place
              them on stores.
            </p>
          </div>
        )}
      </section>

      {(readModels.length > 0 || doc.stores.length > 0) && (
        <section aria-labelledby={`${id}-stores`} className="space-y-3">
          <h3 id={`${id}-stores`} className="text-sm font-semibold">Read stores</h3>
          <ul className="space-y-2">
            {doc.stores.map((s) => {
              const members = s.readModels.flatMap((k) => byKey.get(k) ?? []);
              return (
                <li key={s.id} className="space-y-2 rounded-2xl border bg-card px-3 py-2.5" data-testid={`store-${s.label}`}>
                  <StoreTitle name={s.label}>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" onClick={() => onRemoveStore(s)} aria-label={`Remove store ${s.label}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </StoreTitle>
                  <p className="font-mono text-2xs">
                    {s.readModels.map((k) => byKey.get(k)?.label ?? `${k.replace(/^el:read-model:/, "")} (not in model)`).join(" · ")}
                  </p>
                  <StoreFields
                    name={s.label}
                    value={s}
                    onChange={({ kind, shard, replicas }) => onChangeStore({ storeId: s.id, label: s.label, readModels: s.readModels, kind, shard, replicas })}
                    defaultKind="Any database"
                    shardFields={commonFields(members)}
                    shardHint={tenantShard}
                    shardHintFrom="tenancy"
                  />
                </li>
              );
            })}
          </ul>
          {free.length > 0 && <NewStoreForm free={free} onCreate={onCreateStore} />}
        </section>
      )}

      <section aria-labelledby={`${id}-primaries`} className="space-y-2">
        <h3 id={`${id}-primaries`} className="text-sm font-semibold">Write stores</h3>
        <p className="text-xs text-muted-foreground">
          {doc.topology === "monolith" ? "The one store the API writes to." : "The stores services write to. Share one between services in the Services tab."}
        </p>
        <ul className="space-y-2">
          {primaries.map((n) => {
            const value = doc.primaries[n.primary!] ?? UNSET;
            const change = (v: StoreSettings) => onChangePrimary(n.label, { ...v, target: n.primary! });
            const hasRelay = view.edges.some((e) => e.from === n.id && view.nodes.find((r) => r.id === e.to)?.role === "outbox-relay");
            return (
              <li key={n.id} className="space-y-2 rounded-2xl border bg-card px-3 py-2.5" data-testid={`primary-${n.label}`}>
                <StoreTitle name={n.label} />
                <StoreFields
                  name={n.label}
                  value={value}
                  onChange={change}
                  defaultKind={doc.persistence === "event-sourced" ? "Event store" : "Any database"}
                  shardFields={n.shardFields ?? []}
                  shardHint={n.shardHint}
                  shardHintFrom={n.shardHintFrom}
                />
                {hasRelay && <RelayField name={n.label} value={value.relay ?? null} onChange={(relay) => change({ ...value, relay })} />}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function StoreTitle({ name, children }: { name: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-1.5">
      <Database className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</p>
      {children}
    </div>
  );
}
