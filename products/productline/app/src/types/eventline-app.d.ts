// eventline's kept app logic, reached by the aliases in vite.config.ts (spec 074 FR-001, research R1): only what
// src/lib/eventline-app.ts uses.
declare module "eventline-app/complete" {
  export interface Item {
    label: string;
    kind: string;
    insert: string;
    caretOffset: number;
  }
  export interface Suggestion {
    from: number;
    to: number;
    items: Item[];
    /** The typed word may be a new name, so no option is chosen until an arrow key chooses one. */
    fresh: boolean;
  }
  export interface Name {
    label: string;
    kind: string;
  }
  const complete: {
    namesFrom(model: unknown): Name[];
    suggest(o: { text: string; caret: number; names: Name[]; forced?: boolean }): Suggestion | null;
  };
  export default complete;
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

declare module "eventline-app/comments" {
  const comments: { blockComments(text: string): { spans: [number, number][] } };
  export default comments;
}

declare module "eventline-axi/format" {
  export function format(input: string): { text: string; error: (Error & { line?: number }) | null };
}
