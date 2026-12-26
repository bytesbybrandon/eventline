import { useEffect } from "react";
import { AlignLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Status } from "@/lib/model/status";
import { cn } from "@/lib/utils";

/**
 * The line under the editor (spec 074 FR-050, FR-051): what the parser read, as a live status, and Format.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (once per 140 ms pause)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 4 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: not measured by node --test; e2e format-status.spec.ts reaches both; target >= 70%
 * - CRAP Score: 4.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function StatusLine({ id, status, drawn, readOnly, onFormat }: { id: string; status: Status; drawn?: boolean; readOnly: boolean; onFormat: () => void }) {
  // SC-003: the status line changed on screen.
  useEffect(() => {
    performance.mark("pl:status");
  }, [status.message]);
  return (
    <div className="flex items-start justify-between gap-2">
      <p
        id={id}
        role="status"
        data-testid="model-status"
        data-kind={status.kind}
        className={cn("min-h-5 font-mono text-xs leading-5", status.kind === "error" ? "text-destructive" : "text-muted-foreground")}
      >
        {status.message}
        {status.kind === "ok" && (drawn ? " Parsed and drawn in your browser." : " Parsed in your browser.")}
      </p>
      <Button variant="outline" size="sm" className="h-8 shrink-0 rounded-xl text-xs" onClick={onFormat} disabled={readOnly}>
        <AlignLeft className="mr-1.5 h-3.5 w-3.5" />
        Format
      </Button>
    </div>
  );
}
