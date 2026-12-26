// Completion and what it reads, loaded after the page (spec 079 FR-014): eventline's logic and sentences, and frontline's annotations.
import complete from "eventline-app/complete";
import { EXPLANATIONS } from "eventline-app/explanations";
import eventline from "eventline-axi/parser";
import { ANNOTATIONS } from "frontline-axi/annotations";
import { loadEngine } from "@/lib/eventline-app";

export type { Item, Name, Suggestion } from "eventline-app/complete";
export const { namesFrom } = complete;
export type NamesFrom = typeof namesFrom;

// The rules @accept can name come with the engine, which the page loads for the drawing; until then none is offered.
let rules: { id: string; title: string }[] = [];
loadEngine().then((engine) => { rules = engine.RULES; }, () => {});

/** The suggestions at the caret, with names read by the page's own parser while the statement is half typed (FR-007); `last` is the last model that parsed. */
export const suggestAt = (at: { text: string; caret: number }, last: unknown, forced: boolean) =>
  complete.suggest({ ...at, forced, names: () => complete.namesAt({ ...at, parse: eventline.parse, last }), about: EXPLANATIONS, extensions: ANNOTATIONS, rules });
export type Ask = typeof suggestAt;
