import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RELAYS, RELAY_LABELS, type Relay } from "@/lib/archline";

const OPEN = "open";

const HINTS: Record<Relay | typeof OPEN, string> = {
  open: "Not decided: the relay may poll the outbox or read the transaction log.",
  polling: "Queries the outbox table on a timer. Simple, but adds latency and load, and ids can commit out of order.",
  cdc: "Reads committed outbox inserts from the transaction log. Near real time, in commit order; a stalled relay makes the log grow.",
};

interface Props {
  /** The store's name, for accessible labels. */
  name: string;
  value: Relay | null;
  onChange: (relay: Relay | null) => void;
}

/** How the outbox relay of one store finds new rows. */
export function RelayField({ name, value, onChange }: Props) {
  return (
    <div className="space-y-1">
      <span className="block text-2xs font-medium text-muted-foreground" aria-hidden="true">Outbox relay</span>
      <Select value={value ?? OPEN} onValueChange={(v) => onChange(v === OPEN ? null : (v as Relay))}>
        <SelectTrigger className="h-9 rounded-xl bg-background text-xs" aria-label={`Outbox relay of ${name}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="rounded-xl">
          <SelectItem value={OPEN} className="rounded-lg text-xs">Left open</SelectItem>
          {RELAYS.map((r) => (
            <SelectItem key={r} value={r} className="rounded-lg text-xs">{RELAY_LABELS[r]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-2xs leading-snug text-muted-foreground">{HINTS[value ?? OPEN]}</p>
    </div>
  );
}
