// The only file that imports eventline's kept app logic (spec 074 FR-002), as src/lib/archline.ts is for the engine.
import complete from "eventline-app/complete";
import editing from "eventline-app/editing";
import comments from "eventline-app/comments";
import { format } from "eventline-axi/format";
import eventline from "eventline-axi/parser";
import { planFormat } from "@/lib/model/format-edit";

export type { Item, Name, Suggestion } from "eventline-app/complete";
export type { Edit } from "eventline-app/editing";

export const { namesFrom, suggest } = complete;
// The names for a suggestion while its statement is half typed (spec 079 FR-007), read with the page's own parser.
export const namesNow = (at: { text: string; caret: number }, last: unknown) => complete.namesAt({ ...at, parse: eventline.parse, last });
export const { onEnter, onTab, onType, onBackspace, matchBracket, replaceAll } = editing;
export const blockSpans = (text: string) => comments.blockComments(text).spans;

// The whole engine, in a chunk of its own after the page (spec 078 FR-002, FR-003); the page's script holds only its parser.
export const loadEngine = () => import("eventline-axi").then((m) => m.default);
export type DrawingEngine = Awaited<ReturnType<typeof loadEngine>>;

// eventline's app, for a practice attempt under way, which productline does not open (spec 074 FR-012).
export const eventlineAppHref = (id: string) => `${__EVENTLINE_BASE__}app/#m=${encodeURIComponent(id)}`;

// Where eventline's docs explain a rule (spec 078 FR-051).
export const ruleHref = (rule: string) => `${__EVENTLINE_BASE__}docs/rules/#${rule}`;

// Format with eventline's formatter and editing.js's whole-text edit (spec 074 FR-050).
export const formatEdit = (text: string, selection: [number, number]) => planFormat(text, selection, { format, replaceAll: editing.replaceAll });
