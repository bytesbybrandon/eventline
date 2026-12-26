// The only file that imports eventline's kept app logic (spec 074 FR-002), as src/lib/archline.ts is for the engine.
import editing from "eventline-app/editing";
import comments from "eventline-app/comments";
import { format } from "eventline-axi/format";
import { planFormat } from "@/lib/model/format-edit";

export type { Edit } from "eventline-app/editing";

export const { onEnter, onTab, onType, onBackspace, matchBracket, replaceAll } = editing;
export const blockSpans = (text: string) => comments.blockComments(text).spans;

// The whole engine, in a chunk of its own after the page (spec 078 FR-002, FR-003); the page's script holds only its parser.
export const loadEngine = () => import("eventline-axi").then((m) => m.default);
// Completion with its sentences, in a chunk of its own that the editor asks for when it first gets the focus (spec 079 FR-014).
export const loadCompletion = () => import("@/lib/completion");
export type { Ask, NamesFrom, Suggestion } from "@/lib/completion";
export type DrawingEngine = Awaited<ReturnType<typeof loadEngine>>;

// eventline's app, for a practice attempt under way, which productline does not open (spec 074 FR-012).
export const eventlineAppHref = (id: string) => `${__EVENTLINE_BASE__}app/#m=${encodeURIComponent(id)}`;

// Where eventline's docs explain a rule (spec 078 FR-051).
export const ruleHref = (rule: string) => `${__EVENTLINE_BASE__}docs/rules/#${rule}`;

// Format with eventline's formatter and editing.js's whole-text edit (spec 074 FR-050).
export const formatEdit = (text: string, selection: [number, number]) => planFormat(text, selection, { format, replaceAll: editing.replaceAll });
