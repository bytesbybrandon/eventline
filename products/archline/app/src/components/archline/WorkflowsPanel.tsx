import { useId } from "react";
import { ArrowDown, Highlighter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { WORKFLOW_LABELS, WORKFLOW_STYLES, type View, type Workflow, type WorkflowStyle } from "@/lib/archline";

const OPEN = "open";
const STANDS = "none";

const HINTS: Record<WorkflowStyle, string> = {
  choreographed: "Each service reacts to the events of the one before. Nothing extra to run, but no one place knows how far it got.",
  orchestrated: "One orchestrator listens for the events, sends each command and, when a step fails, the ones that undo it.",
};

interface Props {
  view: View;
  /** The commands that could take a step back. */
  commands: string[];
  /** The workflow highlighted in the diagram. */
  highlighted: string | null;
  onHighlight: (workflow: string | null) => void;
  onStyle: (workflow: string, style: WorkflowStyle) => void;
  onUndo: (command: string, by: string | null) => void;
}

/** Chains of commands that cross services, found in the model's policies. */
export function WorkflowsPanel({ view, commands, highlighted, onHighlight, onStyle, onUndo }: Props) {
  const id = useId();
  if (view.topology === "monolith" || !view.sources.length) return null;

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2" data-testid="workflows">
      <h3 id={`${id}-title`} className="text-sm font-semibold">Workflows</h3>
      <p className="text-xs text-muted-foreground">
        {view.workflows.length
          ? "Each of these crosses services, so no transaction covers all of it. Say how it runs, and what takes a step back when a later one fails."
          : "None. A workflow appears here when an event of one service makes a policy send a command to another."}
      </p>
      <ul className="space-y-2">
        {view.workflows.map((w) => (
          <li key={w.name} className="space-y-3 rounded-2xl border bg-card px-3 py-3" data-testid={`workflow-${w.name}`}>
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-mono text-xs font-semibold">{w.name}</p>
              <Button
                variant={highlighted === w.name ? "default" : "outline"}
                size="sm"
                className="h-8 rounded-xl text-xs"
                aria-pressed={highlighted === w.name}
                aria-label={`Highlight ${w.name} in the diagram`}
                onClick={() => onHighlight(highlighted === w.name ? null : w.name)}
              >
                <Highlighter className="mr-1 h-3.5 w-3.5" />
                Highlight
              </Button>
            </div>
            <div className="space-y-1">
              <Select value={w.style} onValueChange={(v) => onStyle(w.name, v as WorkflowStyle)}>
                <SelectTrigger className="h-9 rounded-xl bg-background text-xs" aria-label={`How ${w.name} runs`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {WORKFLOW_STYLES.map((s) => (
                    <SelectItem key={s} value={s} className="rounded-lg text-xs">{WORKFLOW_LABELS[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-2xs leading-snug text-muted-foreground">{HINTS[w.style]}</p>
            </div>
            <ol className="space-y-2">
              {w.steps.map((s) => <Step key={s.command} step={s} commands={commands} onUndo={onUndo} />)}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Step({ step: s, commands, onUndo }: { step: Workflow["steps"][number] } & Pick<Props, "commands" | "onUndo">) {
  return (
    <li className="space-y-1.5 border-t pt-2">
      {s.event && (
        <p className="flex items-start gap-1.5 text-2xs text-muted-foreground">
          <ArrowDown className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">on <span className="font-mono">{s.event}</span>, by <span className="font-mono">{s.by}</span></span>
        </p>
      )}
      <p className="flex items-baseline justify-between gap-2 text-xs">
        <span className="min-w-0 truncate font-mono font-semibold">{s.command}</span>
        <span className="shrink-0 text-2xs text-muted-foreground">{s.service}</span>
      </p>
      {(s.needsUndo || s.undo) && (
        <Select value={s.undo ?? OPEN} onValueChange={(v) => onUndo(s.command, v === OPEN ? null : v)}>
          <SelectTrigger
            className={cn("h-8 rounded-xl bg-background text-xs", !s.undo && "border-[var(--al-trace)]/50 text-[var(--al-trace)]")}
            aria-label={`What undoes ${s.command}`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value={OPEN} className="rounded-lg text-xs">Nothing undoes it yet</SelectItem>
            <SelectItem value={STANDS} className="rounded-lg text-xs">Meant to stand</SelectItem>
            {commands.filter((c) => c !== s.command).map((c) => (
              <SelectItem key={c} value={c} className="rounded-lg text-xs">Undone by {c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </li>
  );
}
