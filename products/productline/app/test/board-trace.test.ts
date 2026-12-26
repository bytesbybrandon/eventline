// Spec 078 FR-021: what a box leads to and from, in eventline's words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lineage, traceWords } from "../src/lib/model/board-trace.ts";

const arrows = [["a", "b"], ["b", "c"], ["c", "b"], ["x", "c"], ["c", "d"]].map(([from, to]) => ({ from, to }));

test("everything before and after a box is lit, and the arrows walked, through a loop too", () => {
  const lit = lineage("b", arrows);
  assert.deepEqual([...lit.boxes].sort(), ["a", "b", "c", "d", "x"]);
  assert.equal(lit.arrows.size, 5);
  const start = lineage("a", arrows);
  assert.deepEqual([...start.boxes].sort(), ["a", "b", "c", "d"]);
  assert.ok(!start.arrows.has(arrows[3]));
});

test("the trace line says what the box is and what is beside it", () => {
  const boxes = new Map([["a", { id: "a", kind: "actor", label: "Ann", lines: [] }], ["b", { id: "b", kind: "view", label: "List", lines: [] }], ["z", { id: "z", kind: "event", label: "z-done", lines: [] }]]);
  const say = (id: string, repeat = false) => traceWords(boxes.get(id)!, repeat, [{ from: "a", to: "b" }, { from: "a", to: "b" }], boxes);
  assert.equal(say("b"), " is a read model. Fed by Ann.");
  assert.equal(say("a"), " is an actor. Read by List.");
  assert.equal(say("z", true), " is an event (repeat). Nothing links to it in this model.");
});
