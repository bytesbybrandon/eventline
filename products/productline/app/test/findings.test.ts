// Spec 078 User Story 7: eventline's findings in its playground's order and words, on the engine the app ships.
import { test } from "node:test";
import assert from "node:assert/strict";
import { countsIn, foundIn, inOrder, marksOf, PROFILES, type Finding, type Severity } from "../src/lib/model/findings.ts";
import eventline from "eventline-axi";

const ev = eventline as unknown as { parse: (t: string) => unknown; check: (m: unknown, o: { profile: string }) => Finding[]; RULES: { id: string; fix: string }[] };
const f = (severity: Severity, line: number | null, message = `${severity} ${line}`): Finding => ({ severity, line, message, rule: "r", category: "c" });
const box = (id: string, ...lines: [number, number][]) => ({ id, kind: "command", label: id, lines });

test("findings stand worst first, then by line, and one without a line last", () => {
  const got = inOrder([f("info", 1), f("warn", null), f("warn", 9), f("error", 5), f("warn", 2), f("warn", null, "second")]);
  assert.deepEqual(got.map((x) => x.message), ["error 5", "warn 2", "warn 9", "warn null", "second", "info 1"]);
});

test("the counts name each severity there is", () => {
  assert.equal(countsIn([]), "No findings.");
  assert.equal(countsIn([f("error", 1), f("warn", 1), f("warn", 2), f("info", 3)]), "1 error, 2 warnings, 1 hint");
});

test("a line has the mark of its worst finding, and keeps it while the text is ahead", () => {
  const found = [f("info", 2), f("warn", 2), f("info", 4), f("info", null)];
  assert.deepEqual(marksOf(found, "a\nb\nc\nd", "a\nb\nc\nd"), [[2, "warn"], [4, "info"]]);
  assert.deepEqual(marksOf(found, "a\nnew\nb\nc\nd", "a\nb\nc\nd"), [[3, "warn"], [5, "info"]]);
  assert.deepEqual(marksOf(found, "a\nB1\nB2\nB3\nd", "a\nb\nc\nd"), [[2, "warn"], [5, "info"]], "changed lines share one mark");
  assert.deepEqual(marksOf([], "a", "b"), []);
});

test("a box has the messages of the errors and warnings on its lines", () => {
  const found = foundIn([box("x", [1, 3]), box("y", [5, 6], [9, 9]), box("z")], [f("warn", 3), f("info", 1), f("error", 9), f("warn", 4), f("warn", null)]);
  assert.deepEqual([...found], [["x", ["warn 3"]], ["y", ["error 9"]]]);
});

test("every profile is one the engine has, and every rule says how to fix it", () => {
  const model = ev.parse("User -> open(id)\n  --[default]--> [opened { id }]\n");
  for (const { id } of PROFILES) assert.ok(Array.isArray(ev.check(model, { profile: id })));
  assert.ok(ev.RULES.every((r) => r.fix));
});
