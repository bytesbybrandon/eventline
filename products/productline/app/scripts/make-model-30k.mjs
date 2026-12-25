// Writes e2e-productline/fixtures/model-30k.dsl for spec 074 SC-002 and SC-003: twitter-pure.dsl's statements, each
// name numbered, repeated in numbered contexts until the model is at least 30 kB, checked to parse.
// Run: node scripts/make-model-30k.mjs
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parse } = require("eventline-axi/parser");
const source = fs.readFileSync(new URL("../../../eventline/examples/twitter-pure.dsl", import.meta.url), "utf8");
const lines = source.split("\n");
const start = lines.findIndex((l) => l.startsWith("boundary"));
const head = lines.slice(0, start).join("\n");
const body = lines.slice(start).join("\n");
const model = parse(source);
const names = [...model.commands.map((c) => c.name), ...model.events.keys(), ...model.views.map((v) => v.name), ...model.boundaries.map((b) => b.name)];
// Longest first, so tweet-created is renamed before a shorter name inside it could be.
const pattern = new RegExp(`(?<![\\w-])(${[...new Set(names)].sort((a, b) => b.length - a.length).join("|")})(?![\\w-])`, "g");
const copy = (i) => body.replace(pattern, (n) => (n.includes("-") ? `${n}-${i}` : `${n}${i}`)).replace(/^(?=.)/gm, "  ");

let text = head;
for (let i = 1; text.length < 30_000; i++) text += `\ncontext Part${i} {\n${copy(i)}\n}\n`;
parse(text);
fs.writeFileSync(new URL("../e2e-productline/fixtures/model-30k.dsl", import.meta.url), text);
console.log(`model-30k.dsl: ${text.length} bytes`);
