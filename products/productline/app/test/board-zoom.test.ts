// Spec 078 FR-013: the sizes of the drawing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { limit, scaleFor, wheelAxis, zoomWords } from "../src/lib/model/board-zoom.ts";

const pane = { w: 1002, h: 526 };
test("each size of the drawing in its pane", () => {
  const wide = { w: 2000, h: 1000 };
  assert.equal(scaleFor(1, wide, pane), 1);
  assert.equal(scaleFor("width", { w: 1220, h: 5000 }, pane), 0.8); // a tall drawing still fills the width
  assert.equal(scaleFor("height", { w: 5000, h: 625 }, pane), 0.8);
  assert.equal(scaleFor("width", wide, pane), 0.55); // never too small to read
  assert.equal(scaleFor("height", wide, pane), 0.55);
  assert.equal(scaleFor("fit", wide, pane), 0.488);
  assert.equal(scaleFor("fit", { w: 100, h: 100 }, pane), 1.25); // never blown up
  assert.equal(scaleFor("fit", wide, { w: 10, h: 0 }), 0.01); // a pane without a size yet
});
test("a chosen size stays between 20% and 300%", () => {
  assert.deepEqual([0.1, 1, 9].map(limit), [0.2, 1, 3]);
});
test("the size in words", () => {
  assert.deepEqual([zoomWords(1, 1), zoomWords("fit", 0.488), zoomWords("width", 0.5), zoomWords("height", 0.5)], ["100%", "Fit 49%", "Fit width 50%", "Fit height 50%"]);
});
test("a wheel scrolls one axis, and keeps it for a gesture", () => {
  const both = { x: true, y: true };
  assert.equal(wheelAxis({ x: 0, y: 5 }, both, null, false), "y");
  assert.equal(wheelAxis({ x: 9, y: 5 }, both, null, false), "x");
  assert.equal(wheelAxis({ x: 0, y: 5 }, both, null, true), "x");
  assert.equal(wheelAxis({ x: 0, y: 5 }, { x: true, y: false }, null, false), "x");
  assert.equal(wheelAxis({ x: 0, y: 5 }, { x: false, y: false }, null, false), null);
  assert.equal(wheelAxis({ x: 9, y: 0 }, both, "y", false), "y");
});
