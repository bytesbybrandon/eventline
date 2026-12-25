import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { statusOf } from "../src/lib/model/status.ts";

const { parse } = createRequire(import.meta.url)("eventline-axi/parser");
const billing = fs.readFileSync(new URL("../../../eventline/examples/billing.dsl", import.meta.url), "utf8");

test("a model that parses gives its counts, singular and plural", () => {
  const s = statusOf(billing, parse);
  assert.equal(s.kind, "ok");
  assert.match(s.message, /^\d+ commands?, \d+ events?, \d+ read models?, \d+ polic(y|ies)\. Parsed in your browser\.$/);
  assert.ok(s.model);
});

test("an empty model, or one with nothing to count, says there is nothing to read yet", () => {
  assert.equal(statusOf("", parse).kind, "empty");
  assert.equal(statusOf("system Shop {\n}\n", parse).kind, "empty");
});

test("a parse error gives the parser's message and its line", () => {
  const s = statusOf("system Shop {\n}\nUser -> \n", parse);
  assert.equal(s.kind, "error");
  assert.match(s.message, /\(line \d+\)/);
  assert.ok(Number.isInteger(s.line) && s.line! > 0);
  assert.equal(statusOf("x", () => { throw new Error("odd"); }).line, undefined);
});
