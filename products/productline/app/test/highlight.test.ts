// Spec 074 research R3: the ported highlighter gives the same HTML as eventline's playground, line for line, until lane B3
// retires the original. The original is cut out of playground.js by its markers and evaluated here.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { hlLine, paint } from "../src/lib/model/highlight.ts";

const eventline = new URL("../../../eventline/", import.meta.url);
const source = fs.readFileSync(new URL("site/playground.js", eventline), "utf8");
const cut = (from: string, to: string) => {
  const a = source.indexOf(from);
  const b = source.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `marker ${from} not found in playground.js`);
  return source.slice(a, b);
};
const original = new Function(
  `${cut("  const esc = (s) =>", "\n  /* The block comments of the last text painted")}\n` +
    `${cut("  function paint(text, spans) {", "\n\n")}\nreturn { hlLine, paint };`,
)() as { hlLine: (l: string) => string; paint: (t: string, s: [number, number][]) => string };
const { blockComments } = createRequire(import.meta.url)(new URL("lib/comments.js", eventline).pathname);

const examples = fs.readdirSync(new URL("examples/", eventline)).filter((f) => f.endsWith(".dsl"));
const texts = [
  ...examples.map((f) => fs.readFileSync(new URL(`examples/${f}`, eventline), "utf8")),
  'system Shop {\n  /* a block\n  comment */ actor User // and a "line" one\n}\n@arch.cache #id "str\\"ing" -> placeOrder(id)',
];

test("a setting of the system block is plain, and an event is not", () => {
  assert.equal(hlLine("  event-naming: kebab"), "  event-naming: kebab");
  assert.match(hlLine("  publishes: tool-taken"), /<span class="t-ev">tool-taken<\/span>/);
});

test("every line of every example highlights as playground.js does", () => {
  assert.ok(examples.length > 3);
  for (const text of texts) {
    for (const line of text.split("\n")) assert.equal(hlLine(line), original.hlLine(line), line);
    const spans = blockComments(text).spans;
    assert.equal(paint(text, spans), original.paint(text, spans));
  }
});
