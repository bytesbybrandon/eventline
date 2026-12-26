// Which drawing of the model is asked of the engine (spec 078 FR-012, FR-015, FR-017).
import type { Profile } from "./findings.ts";

export type Diagram = "eventmodel" | "context" | "contextmap" | "flow";
export type Theme = "dark" | "light";

type Named = { name: string };
interface Statement {
  line: number;
  endLine?: number;
  context?: string | null;
}
type Emits = { event: string }[];
export interface Command extends Statement, Named {
  actor?: string | null;
  on: Named[];
  from: Named[];
  branches: { emits: Emits; reject: string | null }[];
  always: { emits: Emits } | null;
}
export interface Policy extends Statement {
  name: string | null;
  trigger: { event: string | null; schedule?: string };
  from: Named[];
  rules: { worker: string | null; command: Named | null; emits: Emits }[];
}

/** What the page reads of a parsed model. */
export interface Drawable {
  commands: Command[];
  events: Map<string, { declared?: Statement | null }>;
  views: (Statement & Named & { sources: Named[] })[];
  policies: Policy[];
  contexts: (Statement & Named)[];
  boundaries: (Statement & Named)[];
  workers: (Statement & Named)[];
  services: (Statement & Named)[];
  actors: (Statement & Named)[];
  flows: unknown[];
}

/** eventline's diagrams, in its order: its name for each, the name of its file, and what a model without one must write. */
export const DIAGRAMS: { kind: Diagram; name: string; file: string; needs?: "contexts" | "flows"; reason?: string }[] = [
  { kind: "eventmodel", name: "Event model", file: "event-model" },
  { kind: "context", name: "Context", file: "context" },
  { kind: "contextmap", name: "Context map", file: "context-map", needs: "contexts", reason: "Wrap statements in context Name { ... } to draw this" },
  { kind: "flow", name: "Flows", file: "flow", needs: "flows", reason: "Write flow Name { first, second } to draw this" },
];

/** Every diagram, with the reason when this model has nothing to draw in it. */
export const diagramsOf = (model: Drawable | null) =>
  DIAGRAMS.map(({ kind, name, needs, reason }) => ({ kind, name, reason: needs && !model?.[needs].length ? reason : undefined }));

/** The asked diagram, or the event model when this model no longer has it. */
export const shownDiagram = (asked: Diagram, model: Drawable | null): Diagram => (diagramsOf(model).find((d) => d.kind === asked)?.reason ? "eventmodel" : asked);

export const isEmpty = (m: Drawable) => m.commands.length + m.events.size + m.views.length + m.policies.length === 0;

export const fileName = (kind: Diagram) => `${DIAGRAMS.find((d) => d.kind === kind)!.file}.svg`;

/** Where a link of the engine goes: a box of a diagram, or an address written in the model. */
export interface LinkTarget {
  diagram: Diagram | null;
  node: string | null;
  url: string | null;
}
// The names of the downloads, so links between downloaded drawings work too.
const hrefFor = (t: LinkTarget) => t.url ?? `./${fileName(t.diagram!)}${t.node ? `#${encodeURIComponent(t.node)}` : ""}`;

/** The diagram and box an address leads to, or null for an address outside this page. */
export function linkedBox(href: string): { diagram: Diagram; node: string | null } | null {
  const [file, node] = href.split("#");
  const diagram = DIAGRAMS.find((d) => `./${d.file}.svg` === file)?.kind;
  return diagram ? { diagram, node: node ? decodeURIComponent(node) : null } : null;
}

/** The engine's options for the reader's choices. It draws no links in one context, so a context turns them off (FR-043). */
export const engineOptions = (looseEnds: boolean, context: string | null, links: boolean, profile: Profile) => ({
  showUnused: looseEnds,
  profile,
  ...(context ? { context } : links && { links, href: hrefFor }),
});

// eventline's rule for an address written in a model: only the web, or below this page. Browsers ignore leading control characters.
// eslint-disable-next-line no-control-regex
export const safeHref = (href: string) => /^[\u0000- ]*(https?:|\/|\.\.?\/|#)/i.test(href);
