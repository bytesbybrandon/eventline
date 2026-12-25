import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useEngine } from "@/hooks/use-engine";
import { useAppLink } from "@/hooks/use-share-links";
import { parseArch } from "@/lib/archline";
import { designWithArch, referencesOf } from "./design";
import type { System } from "./systems";

/** A real .arch file, read by the real rules. Its underlined values can be changed. */
export function ArchFile({ system }: { system: System }) {
  const engine = useEngine();
  const lines = system.arch;
  const [picked, setPicked] = useState(() => lines.map(() => 0));
  const text = lines.map((l, i) => `${l.before}${l.options?.[picked[i]] ?? ""}${l.after ?? ""}`.trimEnd()).join("\n");
  const warnings = useMemo(
    () => parseArch(text, referencesOf(engine, system)).diagnostics.filter((d) => d.severity !== "info"),
    [engine, system, text],
  );
  const doc = useMemo(() => designWithArch(engine, system, text), [engine, system, text]);
  const link = useAppLink(doc);

  return (
    <section aria-labelledby="arch-file" className="bg-card py-24 lg:py-36">
      <div className="al-wrap">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <h2 id="arch-file" className="al-display max-w-[14ch] text-[clamp(2.5rem,6.4vw,6.5rem)]">
            Change a line. Read the catch.
          </h2>
          <p className="max-w-sm text-lg leading-relaxed text-muted-foreground">
            Every decision is a line in one small file, checked against your model. Tap an underlined value and see what it
            would have cost you.
          </p>
        </div>

        <ol className="mt-14 border-t-2 border-foreground lg:mt-20" data-testid="arch-file">
          {lines.map((l, i) => {
            const notes = warnings.filter((w) => w.source.line === i + 1);
            return (
              <li
                key={l.before}
                className="grid gap-x-12 gap-y-3 border-b border-foreground/15 py-6 lg:min-h-[7.5rem] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center"
              >
                <code className="font-mono text-[clamp(0.95rem,1.55vw,1.4rem)] leading-relaxed">
                  {l.before}
                  {l.options && (
                    <button
                      type="button"
                      onClick={() => setPicked(picked.map((p, j) => (j === i ? 1 - p : p)))}
                      aria-label={`${l.about}: ${l.options[picked[i]] || "not set"}. Change to ${l.options[1 - picked[i]] || "not set"}`}
                      className="al-value"
                    >
                      {l.options[picked[i]] || `+ ${l.options[1]}`}
                    </button>
                  )}
                  {l.after}
                </code>
                {notes.length > 0 && (
                  <ul className="space-y-3 border-l-2 border-destructive pl-5 text-[0.95rem] leading-relaxed text-destructive">
                    {notes.map((n) => (
                      <li key={n.rule} className="al-fade">{n.message}.</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className="al-display text-2xl sm:text-3xl" data-testid="arch-status">
            {warnings.length
              ? `${warnings.length} warning${warnings.length === 1 ? "" : "s"} to settle`
              : "Nothing left to settle."}
          </p>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <Link to="/docs/arch-language" className="al-link">The .arch language</Link>
            <Link
              to={link}
              className="flex h-12 items-center gap-2 rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Open this file
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
