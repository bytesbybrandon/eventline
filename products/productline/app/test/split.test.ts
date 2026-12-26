// Spec 078 FR-030, FR-031: where the edge between the text and the drawing may be.
import { test } from "node:test";
import assert from "node:assert/strict";
import { splitKey, splitOf } from "../src/lib/model/split.ts";

test("the edge stays between 20% and 70%, and starts at 38% when nothing usable was saved", () => {
  assert.deepEqual([NaN, 3, 38.4, 99].map(splitOf), [38, 20, 38, 70]);
});
test("the edge's keys", () => {
  assert.deepEqual([splitKey("ArrowLeft", false, 38), splitKey("ArrowRight", true, 38), splitKey("Home", false, 38), splitKey("End", false, 38), splitKey("a", false, 38)], [36, 48, 20, 70, null]);
});
