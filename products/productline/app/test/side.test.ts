// Spec 078 FR-035: the project and its side in the address.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readAddress, sideOf, writeAddress } from "../src/lib/model/side.ts";

test("an address holds the project and its side, and reads back", () => {
  assert.equal(writeAddress("a b&c", null), "#project=a%20b%26c");
  assert.equal(writeAddress("a", "architecture"), "#project=a&side=architecture");
  for (const [id, side] of [["a b&c=", "model"], ["x", null]] as const) assert.deepEqual(readAddress(writeAddress(id, side)), { id, side });
});

test("other addresses name no project, and a damaged one is no error", () => {
  for (const hash of ["", "#model", "#diagram-region", "#project=", "#project=%E0%A4%A"]) assert.deepEqual(readAddress(hash), { id: null, side: null }, hash);
});

test("a side the project does not have, or nobody knows, shows Model", () => {
  assert.equal(sideOf("architecture", true), "architecture");
  assert.equal(sideOf("architecture", false), "model");
  assert.equal(sideOf("screens", true), "model");
  assert.equal(sideOf(null, true), "model");
});
