/** What the parser read, in words, as eventline's playground says it (spec 074 FR-051, FR-052). */
export interface Status {
  kind: "ok" | "empty" | "error";
  message: string;
  /** The line of a parse error, for the mark beside the editor. */
  line?: number;
  /** The parsed model, for the completion names; absent on an error. */
  model?: Counted;
}

export interface Counted {
  commands: unknown[];
  events: Map<string, unknown>;
  views: unknown[];
  policies: unknown[];
}

const plural = (n: number, w: string) => n + " " + (n === 1 ? w : w.endsWith("y") ? w.slice(0, -1) + "ies" : w + "s");

/**
 * The status line of a text: its counts, nothing to read yet, or the parser's first error and its line.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (once per 140 ms pause)
 * - Complexity: O(1) beyond the parse, which the cache shares (FR-053)
 * - Cyclomatic Complexity (CC): 6 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: every branch in test/status.test.ts; target >= 80%
 * - CRAP Score: 6.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function statusOf(text: string, parse: (text: string) => unknown): Status {
  let model: Counted;
  try {
    model = parse(text) as Counted;
  } catch (err) {
    const e = err as { message?: string; line?: unknown };
    return { kind: "error", message: String(e.message ?? err), line: Number.isInteger(e.line) && (e.line as number) > 0 ? (e.line as number) : undefined };
  }
  const n = [model.commands.length, model.events.size, model.views.length, model.policies.length];
  if (n.every((x) => x === 0)) return { kind: "empty", message: "Nothing to read yet. Add a command, an event, a read model or a policy.", model };
  const words = [plural(n[0], "command"), plural(n[1], "event"), plural(n[2], "read model"), plural(n[3], "policy")];
  return { kind: "ok", message: words.join(", ") + ". Parsed in your browser.", model };
}
