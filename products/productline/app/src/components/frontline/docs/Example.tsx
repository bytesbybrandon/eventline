import type { ReactNode } from "react";
import type { Check } from "@/lib/frontline-docs";

/** A sentence whose words in backticks are code. */
export const Prose = ({ text }: { text: string }) => <>{text.split("`").map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t))}</>;

/** Text for or from a terminal; it scrolls in its own box, which the keyboard can reach. */
export const Shell = ({ label, children }: { label: string; children: ReactNode }) => <pre className="shell" tabIndex={0} role="group" aria-label={label}>{children}</pre>;

const Line = ({ kind, line, text }: { kind: string; line: number; text: string }) => (
  <ol className="src" start={line}><li className={kind}><span className="no">{line}</span><code className="tx">{text}</code></li></ol>
);

/** One gap of the example model: what the engine reports, the line it is about, and the line that clears it. */
export const Example = ({ check: { finding, gap, verb, now } }: { check: Check }) => (
  <div className="ex">
    <p>frontline reports: <q>{finding}</q></p>
    <Line kind="is-gap" {...gap} />
    <p>{verb === "Add" ? "Add this line, and it clears:" : `Change line ${now.line} to this, and it clears:`}</p>
    <Line kind="is-ok" {...now} />
  </div>
);
