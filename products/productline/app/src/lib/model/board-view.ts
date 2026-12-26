// Which drawing of the model is asked of the engine (spec 078 FR-012, FR-015, FR-017).
export type Diagram = "eventmodel" | "context" | "contextmap" | "flow";
export type Theme = "dark" | "light";

/** What the drawing reads of a parsed model. */
export interface Drawable {
  commands: unknown[];
  events: Map<string, unknown>;
  views: unknown[];
  policies: unknown[];
  contexts: unknown[];
  flows: unknown[];
  actors: { name: string; line: number }[];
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

/** The engine's options for the reader's choices. */
export const engineOptions = (looseEnds: boolean) => ({ showUnused: looseEnds, profile: "core" });

export const fileName = (kind: Diagram) => `${DIAGRAMS.find((d) => d.kind === kind)!.file}.svg`;

// eventline's rule for an address written in a model: only the web, or below this page. Browsers ignore leading control characters.
// eslint-disable-next-line no-control-regex
export const safeHref = (href: string) => /^[\u0000- ]*(https?:|\/|\.\.?\/|#)/i.test(href);
