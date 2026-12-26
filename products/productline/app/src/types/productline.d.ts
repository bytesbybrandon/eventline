// Type declarations for productline's project store (the workspace package productline-project, plain JavaScript):
// only what src/lib/project.ts re-exports (spec 071 research R10).
declare module "productline-project" {
  type ArchDocument = import("archline-axi").ArchDocument;

  export interface TimelineEntry {
    id: string;
    [key: string]: unknown;
  }
  export interface ArchitecturePart {
    on: boolean;
    rev: number;
    text: string;
    positions?: Record<string, { x: number; y: number }>;
    timeline?: TimelineEntry[];
  }
  export interface ProjectPart {
    v: number;
    architecture?: ArchitecturePart;
    drawn?: string;
    [key: string]: unknown;
  }
  export interface ProjectRecord {
    id: string;
    name: string;
    text: string;
    rev: number;
    createdAt: number;
    updatedAt: number;
    project?: ProjectPart;
    practice?: { status: string; [key: string]: unknown };
    [key: string]: unknown;
  }
  export type Part = "model" | "architecture" | "positions";
  export type Failure =
    | { ok: false; reason: "storage" | "deleted" | "practice" | "newer" | "damaged" }
    | { ok: false; reason: "conflict"; parts: Part[]; current: ProjectRecord };
  export type WriteResult = { ok: true; record: ProjectRecord; mine?: ProjectRecord } | Failure;
  export type OpenResult =
    | { ok: true; record: ProjectRecord; readOnly: boolean; project: { ok: true } | { ok: false; reason: "newer" | "damaged" } | null }
    | Failure;
  export interface Summary {
    id: string;
    name: string;
    rev: number;
    updatedAt: number;
    practice?: ProjectRecord["practice"];
  }
  export interface Storage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
    key(index: number): string | null;
    readonly length: number;
  }
  export interface StoreDeps {
    parse: (text: string) => unknown;
    now: () => number;
    uuid: () => string;
  }
  export interface ProjectStore {
    get(id: string): ProjectRecord | null;
    list(): Summary[];
    open(id: string): OpenResult;
    create(fields: { name?: string; text: string; project?: ProjectPart }): WriteResult;
    duplicate(id: string): WriteResult;
    remove(id: string): { ok: true; restore: () => WriteResult } | Failure;
    write(base: ProjectRecord, next: ProjectRecord): WriteResult;
    lost(base: ProjectRecord): Part[];
    apply(from: ProjectRecord, to: ProjectRecord): WriteResult;
    keepMine(next: ProjectRecord): WriteResult;
    loadTheirs(id: string): OpenResult;
    discardProject(id: string): WriteResult;
    meta(): Record<string, unknown>;
    setMeta(fields: Record<string, unknown>): { ok: true; meta: Record<string, unknown> } | Failure;
  }
  export function createProjectStore(storage: Storage, deps: StoreDeps): ProjectStore;

  export interface Step {
    before: ProjectRecord;
    after: ProjectRecord;
  }
  export interface History {
    edit(before: ProjectRecord, after: ProjectRecord): void;
    change(before: ProjectRecord, after: ProjectRecord): void;
    flush(): WriteResult | null;
    undo(): [ProjectRecord, ProjectRecord] | null;
    redo(): [ProjectRecord, ProjectRecord] | null;
    external(record: ProjectRecord, changedParts: Part[]): void;
    size(): number;
  }
  export function createHistory(options: {
    schedule: (fn: () => void, ms: number) => () => void;
    onEnd: (step: Step) => WriteResult;
    limit?: number;
  }): History;
  export function writeBurst(store: ProjectStore, deps: StoreDeps): (step: Step) => WriteResult;
  export const BURST_MS: number;

  export function turnOn(record: ProjectRecord): ProjectRecord;
  export function hide(record: ProjectRecord): ProjectRecord;
  export function modelName(text: string): string;

  export interface Diagnostic {
    severity: string;
    rule: string;
    message: string;
    line?: number;
  }
  export type Opened =
    | { ok: true; from: "text" | "drawn"; diagnostics: Diagnostic[]; unplaced: string[]; doc: ArchDocument }
    | { ok: false; from: "text" | "drawn" | null; diagnostics: Diagnostic[] };
  export function openArchitecture(record: ProjectRecord, deps: { parse: (text: string) => unknown }): Opened | null;
  export function translate(text: string, parse: (text: string) => unknown): { ok: true; [key: string]: unknown } | { ok: false; message: string };
}
