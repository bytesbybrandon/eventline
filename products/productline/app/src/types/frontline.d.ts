// Type declarations for frontline's engine (the workspace package frontline-axi, plain JavaScript) and eventline's checker:
// only what src/lib/frontline.ts and frontline-docs.ts use (spec 075 FR-005).
declare module "frontline-axi" {
  export interface Actor { name: string; line?: number | null }
  export interface Gap { text: string; line?: number | null }
  export interface Field { name: string; type: string | null }
  export interface Input { name: string; type: string | null; optional: boolean }
  export interface Refusal { code: string; reason: string | null; line: number; message: string | null; messageLine: number | null }
  export interface ViewPart {
    kind: "view"; name: string; label: string | null; key: string[]; fields: Field[];
    returns: "one" | "list" | "page" | null; async: boolean; empty: string | null; gaps: Gap[]; line: number; endLine: number;
  }
  export interface CommandPart {
    kind: "command"; name: string; label: string | null; planned: boolean; inputs: Input[]; keyedBy: string[];
    refusals: Refusal[]; success: Gap | null; gaps: Gap[]; line: number; endLine: number;
  }
  export type Part = ViewPart | CommandPart;
  export interface Screen { name: string; stated: boolean; actors: Actor[]; parts: Part[]; gaps: Gap[]; copy?: string[] }
  export interface CoverageItem { id: string; entries: { screen?: string; name?: string; code?: string; actor?: string; line?: number | null }[]; findings: { message: string; line: number | null }[] }
  export interface Result {
    model: { system?: { name: string } | null };
    screens: Screen[];
    coverage: CoverageItem[];
    html: string;
  }
  export interface Counts {
    stated_screens: number; suggested_screens: number; coverage: number; gaps: number; errors: number; warnings: number; infos: number;
  }
  export interface ScreenRow { name: string; kind: "stated" | "suggested"; used_by: string; parts: number }
  export interface CopyRow { screen: string; trigger: string }
  export interface NoScreenRow { name: string; by: string; line: number | null }
  export interface FindingRow { kind: "coverage" | "gap" | "finding"; severity: string; rule: string; message: string; line: number | null }
  /** Each rule as [id, title, why, fix]. */
  export const RULES: [string, string, string, string][];
  export function frontline(text: string, o: { parse: (text: string) => unknown; check: (model: unknown, o: unknown) => unknown[]; file?: string }): Result;
  export function countsOf(r: Result): Counts;
  export function screenRows(r: Result): { screens: ScreenRow[]; copy: CopyRow[]; noScreen: NoScreenRow[] };
  export function findingRows(r: Result): FindingRow[];
}

declare module "frontline-axi/design" {
  type Result = import("frontline-axi").Result;
  type Screen = import("frontline-axi").Screen;
  /** Each of the 29 names with its value as CSS the engine has checked. */
  export type Theme = Record<string, string>;
  export interface Tokens {
    ok: boolean; theme: Theme | null; rows: { name: string; kind: string; value: string; from: "file" | "plain" }[]; set: string | null;
    unused: { count: number; names: string[] }; contrast: { text: string; on: string; contrast: number; drawn: string; changed: boolean }[];
    problems: { name: string | null; message: string }[];
  }
  export const CSS: string;
  export const PLAIN: Theme;
  export const TOKENS: unknown[][];
  export function readTokens(text: string): Tokens;
  export function writeTokens(values: Theme): string;
  export function drawScreen(r: Result, o: { screen: Screen; state?: string; theme?: Theme | null; to?: (s: Screen) => string }): string;
  export function drawPage(r: Result, o: { file?: string; theme?: Theme | null; tokens?: string }): string;
}

declare module "eventline-axi" {
  const eventline: { parse(text: string): unknown; check(model: unknown, o?: unknown): import("../lib/model/findings.ts").Finding[]; RULES: { id: string; fix: string }[]; render(model: unknown, diagram: string, format: "svg", theme: "dark" | "light", options: { showUnused: boolean; profile: string; context?: string; links?: boolean; href?: (target: { diagram: "eventmodel" | "context" | "contextmap" | "flow" | null; node: string | null; url: string | null }) => string }): string; contexts(model: unknown): { name: string; role: string; description: string; commands: number; readmodels: number; events: number; uses: string[]; usedBy: string[] }[]; contextOf(model: unknown, name: string): string };
  export default eventline;
}
