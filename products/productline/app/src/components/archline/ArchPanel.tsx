import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, Check, CircleDot, Info, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ArchReference } from "./ArchReference";
import { archReferences, parseArch, type ArchDocument, type Result } from "@/lib/archline";

interface Props {
  doc: ArchDocument;
  onApply: (text: string) => Result<ArchDocument>;
}

const SEVERITY = {
  error: { Icon: AlertCircle, style: "border-destructive/30 bg-[var(--al-error-bg)] text-destructive hover:border-destructive/60" },
  warn: { Icon: AlertTriangle, style: "border-[var(--al-trace)]/30 bg-[var(--al-trace-bg)] text-[var(--al-trace)] hover:border-[var(--al-trace)]/60" },
  info: { Icon: Info, style: "border-primary/30 bg-accent/50 text-accent-foreground hover:border-primary/60" },
};

/**
 * The Arch tab: the architecture text, its problems and Apply. Its header row wraps on a narrow panel, so it never scrolls sideways (#289).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(L + D) per render where L = .arch lines parsed, D = diagnostics
 * - Cyclomatic Complexity (CC): 9 counted by hand (1, plus stale, the three status ternaries, the stale notice, the problems list, the apply error and the Apply guard); its handlers are counted apart; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e arch-text.spec.ts edits, applies, discards and shows problems, and reflow.spec.ts opens it at 320 px; target >= 70%
 * - CRAP Score: 9.0 at full coverage; threshold <= 25
 * - Caching: archReferences and parseArch through useMemo
 */
export function ArchPanel({ doc, onApply }: Props) {
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(doc.arch);
  // The document text the editor last matched; edits are measured against it.
  const [base, setBase] = useState(doc.arch);
  const [applyError, setApplyError] = useState<string | null>(null);
  const dirty = text !== base;

  // Follow changes made elsewhere (header toggles, the Services tab, undo) unless there are unapplied edits.
  useEffect(() => {
    if (!dirty) {
      setText(doc.arch);
      setBase(doc.arch);
    }
  }, [doc.arch, dirty]);

  const refs = useMemo(() => archReferences(doc.draft), [doc.draft]);
  const { services } = refs;
  const diagnostics = useMemo(() => parseArch(text, refs).diagnostics, [text, refs]);
  const errors = diagnostics.filter((d) => d.severity === "error").length;
  const stale = dirty && doc.arch !== base;

  const apply = () => {
    if (!dirty || errors) return;
    const r = onApply(text);
    if (!r.ok) return setApplyError(r.error!.message);
    setApplyError(null);
    setBase(text);
  };

  const discard = () => {
    setText(doc.arch);
    setBase(doc.arch);
    setApplyError(null);
  };

  // Where the line Add put in goes, selected once the flyout has closed.
  const addedRange = useRef<[number, number] | null>(null);
  const add = (code: string) => {
    const before = text && !text.endsWith("\n") ? `${text}\n` : text;
    addedRange.current = [before.length, before.length + code.length];
    setText(`${before}${code}\n`);
    setApplyError(null);
  };
  const selectAdded = () => {
    const el = area.current;
    if (!el || !addedRange.current) return;
    el.focus();
    el.setSelectionRange(...addedRange.current);
    addedRange.current = null;
  };

  const goTo = (line: number) => {
    const el = area.current;
    if (!el) return;
    const lines = text.split("\n");
    const start = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
    el.focus();
    el.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
  };

  return (
    <div className="flex grow flex-col space-y-4" data-testid="arch-panel">
      <p className="text-sm text-muted-foreground">
        The architecture as text. The style toggles and the Load, Services and Data tabs write here, and what you apply here sets them.
        The eventline model stays the source of what the system does.
      </p>

      <div className="flex grow flex-col space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor={`${id}-text`}>Architecture text</Label>
          <div className="flex items-center gap-2">
            <ArchReference services={services.map((sv) => sv.label)} onAdd={add} onAdded={selectAdded} />
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-medium",
                dirty ? "bg-[var(--al-trace-bg)] text-[var(--al-trace)]" : "bg-[var(--al-added-bg)] text-[var(--al-added)]",
              )}
              data-testid="arch-status"
            >
              {dirty ? <CircleDot className="h-3 w-3" aria-hidden="true" /> : <Check className="h-3 w-3" aria-hidden="true" />}
              {dirty ? "Not applied" : "Applied"}
            </span>
          </div>
        </div>
        <Textarea
          id={`${id}-text`}
          ref={area}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setApplyError(null);
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          spellCheck={false}
          rows={12}
          aria-invalid={errors > 0}
          aria-describedby={`${id}-problems`}
          className="shrink-0 grow rounded-xl bg-card font-mono text-xs leading-relaxed"
          data-testid="arch-text"
        />
      </div>

      {stale && (
        <p role="status" className="flex gap-2 rounded-xl border border-primary/30 bg-accent/50 px-3 py-2 text-xs text-accent-foreground" data-testid="arch-stale">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          The architecture changed elsewhere while you were editing. Applying replaces that change; Discard shows it.
        </p>
      )}

      <div id={`${id}-problems`} aria-live="polite">
        {diagnostics.length > 0 ? (
          <ul className="space-y-1.5" data-testid="arch-diagnostics">
            {diagnostics.map((d, i) => {
              const { Icon, style } = SEVERITY[d.severity];
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => d.source.line && goTo(d.source.line)}
                    className={cn(
                      "flex w-full gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      style,
                    )}
                    data-testid="arch-diagnostic"
                    data-severity={d.severity}
                  >
                    <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {d.source.line && <span className="mr-1.5 font-mono font-semibold">line {d.source.line}</span>}
                      {d.message}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">No problems found.</p>
        )}
      </div>

      {applyError && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-[var(--al-error-bg)] px-3 py-2 font-mono text-xs text-destructive">
          {applyError}
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <Button className="h-11 rounded-xl font-semibold" onClick={apply} disabled={!dirty || errors > 0} data-testid="arch-apply">
          <Play className="mr-1.5 h-4 w-4" />
          Apply
          <span className="ml-2 hidden font-mono text-2xs font-normal opacity-80 sm:inline">Ctrl+Enter</span>
        </Button>
        <Button variant="outline" className="h-11 rounded-xl" onClick={discard} disabled={!dirty}>
          <RotateCcw className="mr-1.5 h-4 w-4" />
          Discard
        </Button>
      </div>

    </div>
  );
}
