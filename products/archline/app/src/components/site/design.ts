// The landing page's drawing: an example system, designed by the real engine from the .arch lines that the demands in
// the hero sentence write.
import { DEFAULT_ARCH, archReferences, importEventline, type ArchDocument, type Archline, type ArchNode, type View } from "@/lib/archline";
import type { System } from "./systems";

// Each example is imported once.
const imported = new WeakMap<System, ArchDocument>();
function importedOf(engine: Archline, system: System): ArchDocument {
  let doc = imported.get(system);
  if (!doc) {
    doc = engine.importDraft(engine.initialState(), importEventline(system.model, system.id).value!).value!;
    imported.set(system, doc);
  }
  return doc;
}

export const LOADS = [20, 800, 2500, 7000];

export interface Demands {
  /** Index into LOADS. */
  load: number;
  rush: boolean;
  fast: boolean;
  zone: boolean;
}
export type DemandKey = keyof Demands;

export const CALM: Demands = { load: 0, rush: false, fast: false, zone: false };

/** Each demand is one revision of the drawing, lettered in the order the sentence states them. */
export const REVISIONS: Record<DemandKey, string> = { load: "A", rush: "B", fast: "C", zone: "D" };
const KEYS = Object.keys(REVISIONS) as DemandKey[];

export const loadText = (d: Demands) => LOADS[d.load].toLocaleString("en-US");

export interface DemandLine {
  text: string;
  /** The demands that shaped it. */
  demands: DemandKey[];
}

/** The .arch lines the demands write: the load shared out over the operations, and what is asked of each. */
export function linesFor({ traffic: { rush, read, rest } }: System, d: Demands): DemandLine[] {
  const rps = (share: number) => `${Math.round(LOADS[d.load] * share)} rps`;
  const by = (...keys: DemandKey[]) => keys.filter((k) => d[k]);
  return [
    {
      text: `C: ${rush.command} (${rps(rush.share)}${d.rush ? `, burst x10) | PA/EL idempotent(${rush.repeatKey})` : ")"}`,
      demands: by("load", "rush"),
    },
    ...(rest ? [{ text: `C: ${rest.command} (${rps(rest.share)})`, demands: by("load") }] : []),
    { text: `Q: ${read.readModel} (${rps(read.share)})${d.fast ? " -> <200ms read p95 | PA/EL cache" : ""}`, demands: by("load", "fast") },
    ...(d.zone ? [{ text: "zones 2", demands: by("zone") }] : []),
  ];
}

/** A design with these lines under the default style. */
export const withLines = (engine: Archline, doc: ArchDocument, lines: string[]): ArchDocument =>
  engine.editArch(doc, `${DEFAULT_ARCH}\n${lines.join("\n")}\n`).value!;

/** The design the demands lead to, made one demand at a time, and which demand added each node. */
export function designFor(engine: Archline, system: System, d: Demands) {
  const write = (doc: ArchDocument, demands: Demands) => withLines(engine, doc, linesFor(system, demands).map((l) => l.text));
  const added = new Map<string, DemandKey>();
  let soFar = CALM;
  let doc = write(importedOf(engine, system), soFar);
  for (const key of KEYS.filter((k) => d[k])) {
    soFar = { ...soFar, [key]: d[key] };
    doc = write(doc, soFar);
    for (const { id } of doc.history[doc.history.length - 1].changes.nodesAdded) added.set(id, key);
  }
  return { doc, added };
}

export const designWithArch = (engine: Archline, system: System, text: string): ArchDocument => engine.editArch(importedOf(engine, system), text).value!;

export const referencesOf = (engine: Archline, system: System) => archReferences(importedOf(engine, system).draft);

export interface Part {
  node: ArchNode;
  label: string;
  /** How many copies run, and at the peak of a rush; more than one is drawn as a stacked box. */
  instances: number;
  count: number;
  /** The demand that added it, or null when the model needs it anyway. */
  addedBy: DemandKey | null;
}

/** The nodes of a design, with the copies of its API as one part. */
export function stackCopies(view: View) {
  const copies = view.nodes.filter((n) => n.role === "api").length;
  return view.nodes
    .filter((n) => n.role !== "api" || n.id === "b:api-1")
    .map((node) => {
      // Without loads every copy is a node of its own; with them, one node says how many it runs.
      if (node.role === "api" && copies > 1) return { node, label: `API Server ×${copies}`, instances: copies, count: copies };
      return { node, label: node.label, instances: node.instances ?? 1, count: node.ceiling ?? 1 };
    });
}

export const partsOf = (view: View, added: Map<string, DemandKey>): Part[] =>
  stackCopies(view).map((p) => ({ ...p, addedBy: added.get(p.node.id) ?? null }));
