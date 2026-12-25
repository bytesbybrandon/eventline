import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { RevTag } from "@/components/site/RevTag";
import { cn } from "@/lib/utils";

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Text keeps a readable measure; drawings (Figure) take the whole column.

/** `rev` letters a section that describes a revision, as its drawing does. */
export function H2({ children, rev }: { children: string; rev?: string }) {
  const id = slugify(children);
  return (
    <h2 id={id} className="al-display mt-16 scroll-mt-8 text-3xl first:mt-0 sm:text-4xl">
      <a href={`#${id}`} className="transition-colors hover:text-primary">
        {rev && <span className="mr-3 inline-block translate-y-[0.08em]"><RevTag letter={rev} /></span>}
        {children}
      </a>
    </h2>
  );
}

export function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-8 text-xl font-semibold">{children}</h3>;
}

export function P({ children }: { children: ReactNode }) {
  return <p className="mt-4 max-w-3xl text-[1.0625rem] leading-relaxed text-foreground/90">{children}</p>;
}

export function C({ children }: { children: ReactNode }) {
  return <code className="rounded-md bg-accent px-1.5 py-0.5 font-mono text-[0.85em] text-accent-foreground">{children}</code>;
}

export function Code({ children, title }: { children: string; title?: string }) {
  return (
    <div className="mt-5 max-w-3xl overflow-hidden rounded-2xl border border-foreground/20 bg-card">
      {title && <div className="border-b border-foreground/20 px-5 py-2.5 font-mono text-sm font-semibold">{title}</div>}
      <pre
        tabIndex={0}
        role="group"
        aria-label={title ?? "Code"}
        className="overflow-x-auto px-5 py-4 font-mono text-sm leading-7 text-foreground -outline-offset-2"
      >
        {children}
      </pre>
    </div>
  );
}

export function Note({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <div
      className={cn(
        "mt-6 flex max-w-3xl gap-3 rounded-2xl border px-5 py-4 leading-relaxed",
        tone === "warn"
          ? "border-[var(--al-trace)]/30 bg-[var(--al-trace-bg)] text-[var(--al-trace)]"
          : "border-primary/25 bg-accent/60 text-accent-foreground",
      )}
    >
      <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 text-[1.0625rem] leading-relaxed text-foreground/90 marker:text-primary">{children}</ul>;
}

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="mt-4 max-w-3xl list-decimal space-y-2 pl-6 text-[1.0625rem] leading-relaxed text-foreground/90 marker:font-semibold marker:text-primary">{children}</ol>;
}

/** Ruled like the parts list of a drawing. */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div tabIndex={0} role="group" aria-label={`Table: ${head.join(", ")}`} className="mt-6 max-w-3xl overflow-x-auto">
      <table className="w-full min-w-table border-b border-foreground/20 text-left">
        <thead>
          <tr className="border-b-2 border-foreground">
            {head.map((h) => (
              <th key={h} scope="col" className="py-2.5 pr-6 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-foreground/20 align-top first:border-t-0">
              {r.map((cell, j) => (
                <td key={j} className="py-3 pr-6 leading-relaxed text-foreground/90">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
