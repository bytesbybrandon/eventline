import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { planFormat } from "../src/lib/model/format-edit.ts";

const require = createRequire(import.meta.url);
const { format } = require("eventline-axi/format");
const { replaceAll } = require("../../../eventline/site/app/editing.js");

test("Format gives editing.js's edit, nothing for text that is laid out or does not parse, and a refusal's reason", () => {
  const text = "system Shop {\n}\n   actor User {}\n";
  const r = planFormat(text, [0, 0], { format, replaceAll });
  assert.ok(r && "edit" in r);
  const after = text.slice(0, r.edit.from) + r.edit.insert + text.slice(r.edit.to);
  assert.equal(after, format(text).text);
  // A selection inside an unchanged first line keeps both ends.
  const kept = planFormat(text, [7, 11], { format, replaceAll });
  assert.ok(kept && "edit" in kept);
  assert.deepEqual([kept.edit.selStart, kept.edit.selEnd], [7, 11]);
  assert.equal(planFormat(format(text).text, [0, 0], { format, replaceAll }), null);
  assert.equal(planFormat("system Shop {\n}\nUser -> \n", [0, 0], { format, replaceAll }), null);
  const refusal = Object.assign(new Error("Formatting would change the model."), { name: "FormatError" });
  assert.deepEqual(planFormat(text, [0, 0], { format: () => ({ text, error: refusal }), replaceAll }), { refused: "Formatting would change the model." });
});
