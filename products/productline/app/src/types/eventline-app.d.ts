// eventline's kept app logic, reached by the aliases in vite.config.ts (spec 074 FR-001, research R1): only what
// src/lib/eventline-app.ts and completion.ts use.
declare module "eventline-app/complete" {
  export interface Item {
    label: string;
    kind: string;
    insert: string;
    caretOffset: number;
    /** One sentence on what it is for, once the app passes the sentences. */
    about?: string;
  }
  export interface Suggestion {
    from: number;
    to: number;
    items: Item[];
    /** The typed word may be a new name, so no option is chosen until an arrow key chooses one. */
    fresh: boolean;
  }
  /** An annotation of another tool, such as frontline's. */
  export interface Annotation { namespace: string; name: string; on: string[]; form: string; about: string; values: string | string[] }
  export interface Name {
    label: string;
    kind: string;
  }
  const complete: {
    namesFrom(model: unknown): Name[];
    namesAt(o: { text: string; caret: number; parse: (text: string) => unknown; last: unknown }): Name[];
    suggest(o: { text: string; caret: number; names: Name[] | (() => Name[]); forced?: boolean; about?: unknown; extensions?: Annotation[]; rules?: { id: string; title: string }[] }): Suggestion | null;
  };
  export default complete;
}

declare module "eventline-app/explanations" {
  export const EXPLANATIONS: { keywords: Record<string, string>; annotations: Record<string, string> };
}

declare module "frontline-axi/annotations" {
  import type { Annotation } from "eventline-app/complete";
  export const ANNOTATIONS: Annotation[];
}

declare module "eventline-app/editing" {
  export interface Edit {
    from: number;
    to: number;
    insert: string;
    selStart: number;
    selEnd: number;
  }
  const editing: {
    onEnter(text: string, s: number, e: number): Edit | null;
    onTab(text: string, s: number, e: number, shift: boolean): Edit | null;
    onType(text: string, s: number, e: number, ch: string): Edit | null;
    onBackspace(text: string, s: number, e: number): Edit | null;
    matchBracket(text: string, caret: number): [number, number] | null;
    replaceAll(text: string, next: string, caret: number): Edit;
  };
  export default editing;
}

declare module "eventline-app/store" {
  export interface Kept { id: string; name: string; text: string; rev: number; updatedAt: number }
  export type Row = Omit<Kept, "text">;
  export type Saved = { ok: true; model: Kept } | { ok: false; reason: string; current?: Kept };
  export interface Store {
    get(id: string): Kept | null;
    list(): Row[];
    create(fields: { name: string | null; text: string }): Saved;
    update(id: string, fields: { name: string }): Saved;
    remove(id: string): { ok: true; restore: () => Saved } | { ok: false; reason: string };
    meta(): { last?: string };
    setMeta(fields: { last: string }): unknown;
    isModelKey(key: string): boolean;
  }
  /** The part of the browser's storage the store uses. */
  export type Box = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
  const store: {
    uuidv7(now: number, random: (n: number) => Uint8Array): string;
    modelName(text: string): string;
    createStore(storage: Box, deps: { now: () => number; uuid: () => string }): Store;
  };
  export default store;
}

declare module "eventline-app/session" {
  import type { Kept, Store } from "eventline-app/store";
  export interface State {
    id: string | null;
    name: string;
    text: string;
    status: "draft" | "saving" | "saved" | "failed" | "conflict" | "deleted";
    theirs: Kept | null;
  }
  export interface Session {
    readonly state: State;
    openDraft(text: string, name?: string | null): void;
    openModel(id: string): boolean;
    edit(text: string): void;
    flush(): void;
    storageChanged(): void;
    keepMine(): void;
    loadTheirs(): void;
    saveAsNew(): void;
    needsLeaveWarning(): boolean;
  }
  const session: {
    acceptImport(name: string, bytes: Uint8Array): { ok: true; name: string; text: string } | { ok: false; reason: "empty" | "too-large" | "binary" };
    createSession(deps: { store: Store; modelName: (text: string) => string; schedule: (fn: () => void, ms: number) => () => void; onChange: (s: State) => void }): Session;
  };
  export default session;
}

declare module "eventline-app/comments" {
  const comments: { blockComments(text: string): { spans: [number, number][] } };
  export default comments;
}

declare module "eventline-axi/format" {
  export function format(input: string): { text: string; error: (Error & { line?: number }) | null };
}
