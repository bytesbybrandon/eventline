// Spec 078 FR-018: eventline's starter model, compared with the text in its playground until lane B3 retires it.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { STARTER } from "../src/lib/model/starter.ts";

test("the starter model is eventline's", () => {
  const source = fs.readFileSync(new URL("../../../eventline/site/playground.js", import.meta.url), "utf8");
  const list = /const START = (\[[\s\S]*?\]\.join\('\\n'\))/.exec(source)![1];
  assert.equal(STARTER, new Function(`return ${list}`)());
});
