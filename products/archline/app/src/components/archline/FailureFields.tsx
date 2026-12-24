import { useId, useState } from "react";
import { ChevronDown, ShieldAlert } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  FALLBACKS,
  FALLBACK_LABELS,
  failureOf,
  type ArchDocument,
  type Failure,
  type Fallback,
  type FailureInput,
  type Operation,
  type Result,
} from "@/lib/archline";
import { LoadField } from "./LoadField";

const OPEN = "open";
// Degrading needs words for the lesser answer; this is where they start.
const DEGRADES_TO = "the last known answer";

interface Props {
  operation: Operation;
  onChange: (failure: FailureInput) => Result<ArchDocument>;
}

/** What one operation does when it is slow, broken or asked for too often. */
export function FailureFields({ operation: o, onChange }: Props) {
  const id = useId();
  const failure = failureOf(o);
  const [open, setOpen] = useState(false);
  const save = (change: Partial<Failure>) => onChange({ kind: o.kind as "C" | "Q", operation: o.name, ...failure, ...change });
  const summary = [failure.timeout, failure.onFailure, failure.limit && `max ${failure.limit}`].filter(Boolean).join(" · ");

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger
        className="flex w-full items-center gap-1.5 rounded-lg py-1 text-left text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&[data-state=open]>svg:last-child]:rotate-180"
        aria-label={`When ${o.name} fails`}
      >
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{summary ? <span className="font-mono text-foreground">{summary}</span> : "When it fails"}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 pt-1.5">
        <Select
          value={failure.onFailure ?? OPEN}
          onValueChange={(v) => save({ onFailure: v === OPEN ? null : (v as Fallback), degradesTo: v === "degrades" ? failure.degradesTo ?? DEGRADES_TO : null })}
        >
          <SelectTrigger className="h-9 rounded-xl bg-background text-xs" aria-label={`What ${o.name} does when it fails`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value={OPEN} className="rounded-lg text-xs">Not decided</SelectItem>
            {FALLBACKS.map((f) => (
              <SelectItem key={f} value={f} className="rounded-lg text-xs">{FALLBACK_LABELS[f]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {failure.onFailure === "degrades" && (
          <LoadField value={failure.degradesTo ?? ""} placeholder={DEGRADES_TO} label={`What users get instead of ${o.name}`} onSave={(degradesTo) => save({ degradesTo })} />
        )}
        <div className="grid grid-cols-2 items-start gap-2">
          <div className="space-y-1">
            <Label htmlFor={`${id}-timeout`} className="text-2xs font-medium text-muted-foreground">Timeout</Label>
            <LoadField id={`${id}-timeout`} value={failure.timeout ?? ""} placeholder="200ms" label={`Timeout of ${o.name}`} onSave={(timeout) => save({ timeout })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${id}-limit`} className="text-2xs font-medium text-muted-foreground">Rate limit</Label>
            <LoadField id={`${id}-limit`} value={failure.limit ?? ""} placeholder="100 rps per userId" label={`Rate limit of ${o.name}`} onSave={(limit) => save({ limit })} />
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
