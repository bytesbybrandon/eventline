// Spec 078 FR-020, FR-022: from a box to its lines and back, on the engine's own drawing.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import eventline from "eventline-axi";
import { boxAt, lineBefore, linesOf, litLines, renamed, splitName, type Box } from "../src/lib/model/board-lines.ts";

const root = new URL("../../../eventline/", import.meta.url);
const { blockComments } = createRequire(import.meta.url)(new URL("lib/comments.js", root).pathname);
const ev = eventline as unknown as { parse: (t: string) => never; render: (m: unknown, k: string, f: string, t: string, o: unknown) => string };
const billing = fs.readFileSync(new URL("examples/billing.dsl", root), "utf8");

// The boxes as BoardCanvas reads them, taken here from the SVG text.
function boxesOf(text: string, profile = "core"): Box[] {
  const svg = ev.render(ev.parse(text), "eventmodel", "svg", "dark", { showUnused: true, profile });
  return [...svg.matchAll(/<g class="nd"([^>]*)>/g)].flatMap(([, attrs]) => {
    const at = (n: string) => new RegExp(` data-${n}="([^"]*)"`).exec(attrs)?.[1];
    if (at("of")) return [];
    return [{ id: at("id")!, kind: at("kind")!, label: at("label")!, lines: (at("lines") ?? "").split(",").filter(Boolean).map((s) => s.split("-").map(Number) as [number, number]) }];
  });
}
const lineOf = (text: string, part: string) => text.slice(0, text.indexOf(part)).split("\n").length;
const spans = (t: string) => blockComments(t).spans;

test("a statement's lines are the engine's, and an event's are where its name is written in code", () => {
  const boxes = boxesOf(billing);
  const refund = boxes.find((b) => b.id === "cmd:refundInvoice")!;
  assert.deepEqual(linesOf(refund, billing, spans(billing)), refund.lines);
  const text = "A -> open(id)\n  --[default]--> [door-opened { id }]\n// door-opened\n/* door-opened\ndoor-opened */\nreadmodel R(id) = [door-opened*(id)] => { id: id }\nA -> shut(id)\n  --[default]--> [door-opened-twice { id }]\n";
  const event = boxesOf(text).find((b) => b.id === "evt:door-opened")!;
  assert.deepEqual(linesOf(event, text, spans(text)), [[2, 2], [6, 6]]);
});

test("the caret on an event's name gives the event, elsewhere the smallest statement around it", () => {
  const boxes = boxesOf(billing);
  const at = billing.indexOf("openInvoice(");
  assert.equal(boxAt(boxes, billing, at + 3), "cmd:openInvoice");
  const event = billing.indexOf("invoice-opened {");
  assert.equal(boxAt(boxes, billing, event + 2), "evt:invoice-opened");
  assert.equal(boxAt(boxes, billing, billing.indexOf("system BillingPlatform")), null);
});

test("the caret on the line that declares an actor gives the actor", () => {
  const boxes: Box[] = [{ id: "actor:open", kind: "actor", label: "Customer", lines: [[9, 9], [20, 24]] }];
  assert.equal(boxAt(boxes, billing, billing.indexOf("actor Customer") + 2, [{ name: "Customer", line: lineOf(billing, "actor Customer") }]), "actor:open");
});

test("a processor wins over an implied read model on the same lines", () => {
  const boxes: Box[] = [
    { id: "view:a", kind: "view", label: "a", lines: [[1, 3]] },
    { id: "pol:w", kind: "policy", label: "w", lines: [[1, 3]] },
    { id: "view:b", kind: "view", label: "b", lines: [[1, 3]] },
  ];
  assert.equal(boxAt(boxes, "x\ny\nz", 0), "pol:w");
});

test("lit lines stay on their text while other lines change", () => {
  const was = ["a", "b", "c", "d"];
  assert.deepEqual([1, 2, 3, 4, 5].map((_, i) => lineBefore(["a", "new", "b", "c", "d"], was)(i)), [1, 2, 2, 3, 4]);
  assert.deepEqual(litLines([[2, 3]], "a\nx\ny\nb\nc\nd", "a\nb\nc\nd"), [2, 3, 4, 5]); // typed above it, it grows, as in the mock
  assert.deepEqual(litLines([[3, 3]], "a\nb\nc!\nd", "a\nb\nc\nd"), [3]);
  assert.deepEqual(litLines([[2, 3]], "a\nb\nc\nd", "a\nb\nc\nd"), [2, 3]);
});

test("a retyped name stays the selected box, a removed one is none", () => {
  const now = boxesOf(billing.replaceAll("refundInvoice", "payBack"));
  assert.equal(renamed(boxesOf(billing), now, "cmd:refundInvoice"), "cmd:payBack");
  assert.equal(renamed(boxesOf(billing), boxesOf(billing), "cmd:openInvoice"), "cmd:openInvoice");
  assert.equal(renamed(boxesOf(billing), boxesOf(billing), "cmd:nothing"), null);
  assert.equal(renamed([{ id: "a", kind: "k", label: "a", lines: [] }], [], "a"), null);
});

test("a name is split out of its line whole", () => {
  assert.deepEqual(splitName("  -> open(id) reopen open", "open"), [["  -> ", false], ["open", true], ["(id) reopen ", false], ["open", true]]);
  assert.deepEqual(splitName("a-b* a-b-c", "a-b"), [["a-b", true], ["* a-b-c", false]]);
  assert.deepEqual(splitName("x", ""), [["x", false]]);
});
