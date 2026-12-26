// Which part of a model is drawn, and where a name is (spec 078 FR-040 to FR-042).
import { renamed, type Box } from "./board-lines.ts";
import type { Diagram, Drawable } from "./board-view.ts";

/** A row of the engine's `contexts(model)`; the one for what is in no context has no role. */
export interface ContextRow {
  name: string;
  role: string;
  description: string;
  commands: number;
  readmodels: number;
  events: number;
  uses: string[];
  usedBy: string[];
}

/** What is drawn besides one context by its name: the cards, or the whole model. */
export const OVERVIEW = null;
export const EVERYTHING = "";
export type Shown = string | null;

/** The reader's last choice, with the contexts there were then, to follow one whose name is retyped, and the names, to tell another model. */
export interface Choice {
  shown: Shown;
  among: string[];
  names: string[];
}

const LARGE = 60;
/** The contexts the engine can draw by themselves. */
export const contextsIn = (rows: ContextRow[]) => rows.filter((r) => r.role).map((r) => r.name);
export const titleOf = (name: string, rows: ContextRow[]) => (contextsIn(rows).includes(name) ? name : "Outside any context");

/** The names of the statements, as often as each is written. */
export const statementNames = (model: Drawable) => [...model.commands, ...model.views].map((s) => s.name).concat([...model.events.keys()]);

/** Whether a text read now is the one that was being edited: at least half of its names were there. Another one was pasted over it otherwise. */
function isSame(was: string[], now: string[]): boolean {
  const had = new Set(was);
  return now.filter((name) => had.has(name)).length * 2 >= now.length;
}

/** A model that opens on its overview (spec D8). */
export const isLarge = (rows: ContextRow[]) => contextsIn(rows).length > 1 && rows.reduce((n, r) => n + r.commands + r.readmodels + r.events, 0) > LARGE;

/**
 * What is drawn: the reader's choice while the model has it, under its new name too, else what the model opens on.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (once per model read)
 * - Complexity: O(C + S) where C, S = contexts and statements
 * - Cyclomatic Complexity (CC): 8 measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: every branch in test/contexts-view.test.ts; target >= 80%
 * - CRAP Score: 8.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function shownIn(rows: ContextRow[], names: string[], choice?: Choice): Shown {
  const now = contextsIn(rows);
  if (now.length < 2) return EVERYTHING;
  const opens = isLarge(rows) ? OVERVIEW : EVERYTHING;
  if (!choice || !isSame(choice.names, names)) return opens;
  if (!choice.shown || now.includes(choice.shown)) return choice.shown;
  return choice.among.length === now.length ? now[choice.among.indexOf(choice.shown)] : opens;
}

/** The context of the statement on a line, or of the line that opens one; undefined for any other line. */
export function contextAt(model: Drawable, line: number): string | undefined {
  const declared = [...model.events.values()].flatMap((e) => e.declared ?? []);
  const all = [...model.commands, ...model.views, ...model.policies, ...model.boundaries, ...model.workers, ...declared];
  const at = all.find((x) => x.line <= line && line <= (x.endLine ?? x.line));
  return at?.context ?? model.contexts.find((c) => c.line === line)?.name;
}

/** The names that hold those letters, eight at most, those that start with them first. */
export function matches(names: string[], letters: string): string[] {
  const small = letters.toLowerCase();
  const starts = (name: string) => name.toLowerCase().startsWith(small);
  const found = names.filter((name) => name.toLowerCase().includes(small));
  return [...found.filter(starts), ...found.filter((name) => !starts(name))].slice(0, 8);
}

/** Where a name is drawn: its box, or its group for a boundary, in which diagram and context; and its line. */
export interface Place {
  id: string;
  diagram: Diagram;
  context: string;
  line?: number;
}

type Named = { name: string; line: number; context?: string | null };
/** The engine writes Context.name in a box's id when two contexts have the name. */
const boxId = (list: Named[], x: Named) => (new Set(list.filter((y) => y.name === x.name).map((y) => y.context)).size > 1 && x.context ? `${x.context}.${x.name}` : x.name);

/**
 * The place of a name, given the context the engine says it has. An event's line is only known where it is declared.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (once per name asked for)
 * - Complexity: O(S) where S = statements
 * - Cyclomatic Complexity (CC): 9 measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: every branch in test/contexts-view.test.ts; target >= 80%
 * - CRAP Score: 9.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function placeOf(model: Drawable, name: string, home: string, rows: ContextRow[]): Place | null {
  const within = (context?: string | null) => (context && contextsIn(rows).includes(context) ? context : EVERYTHING);
  const event = model.events.get(name);
  if (event) return { id: `evt:${name}`, diagram: "eventmodel", context: within(home), line: model.events.get(name)!.declared?.line };
  for (const [prefix, list] of [["cmd", model.commands], ["view", model.views], ["bnd", model.boundaries], ["policy", model.policies]] as [string, Named[]][]) {
    const x = list.find((y) => y.name === name);
    if (x) return { id: `${prefix}:${boxId(list, x)}`, diagram: "eventmodel", context: within(home || x.context), line: x.line };
  }
  const runs = model.policies.find((p) => p.rules.some((r) => r.worker === name));
  if (runs) return { id: runs.name ? `policy:${boxId(model.policies as Named[], runs as Named)}` : `pol:${name}`, diagram: "eventmodel", context: within(home), line: runs.line };
  const sends = model.commands.find((c) => c.actor === name);
  if (sends) return { id: `actor:${boxId(model.commands, sends)}`, diagram: "eventmodel", context: within(sends.context), line: sends.line };
  return outsideModel(model, name);
}

/** A service or an actor that sends nothing: only the context diagram has them. */
function outsideModel(model: Drawable, name: string): Place | null {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  for (const [prefix, list] of [["service", model.services], ["actor", model.actors]] as const) {
    const x = list.find((y) => y.name === name);
    if (x) return { id: `${prefix}:${slug}`, diagram: "context", context: EVERYTHING, line: x.line };
  }
  return null;
}

/** Every name that can be asked for: those completion knows, and the workers and policies (FR-042). */
export const namesOf = (model: Drawable, known: { label: string }[]) => [
  ...new Set([...known.map((n) => n.label), ...model.policies.flatMap((p) => [p.name, ...p.rules.map((r) => r.worker)])].filter((n) => n !== null && n !== undefined)),
];

/** Whether a name is shown in the drawing that is open; a command of another context is there without its lines, so it is not. */
export function drawnHere(place: Place, box: Box | undefined, diagram: Diagram, shown: Shown): boolean {
  if (shown === OVERVIEW || place.diagram !== diagram) return false;
  if (box) return box.lines.length > 0 || box.kind === "event" || diagram === "context";
  return shown === EVERYTHING || shown === place.context;
}

/** The box to keep selected in a new drawing: in the same place under its new name too, elsewhere only itself. */
export function keptBox(was: Box[], now: Box[], samePlace: boolean, id: string | null): string | null {
  if (!id) return null;
  if (samePlace) return renamed(was, now, id);
  return now.some((b) => b.id === id) ? id : null;
}
