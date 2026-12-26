// Spec 078 FR-040 to FR-042: what is drawn, and where a name is, on the engine the app ships.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import eventline from "eventline-axi";
import type { Drawable } from "../src/lib/model/board-view.ts";
import { contextAt, contextsIn, drawnHere, EVERYTHING, isLarge, keptBox, matches, namesOf, OVERVIEW, placeOf, shownIn, statementNames, titleOf, type ContextRow } from "../src/lib/model/contexts-view.ts";

const ev = eventline as unknown as {
  parse: (t: string) => Drawable;
  contexts: (m: Drawable) => ContextRow[];
  contextOf: (m: Drawable, n: string) => string;
  render: (m: Drawable, k: string, f: string, t: string, o: unknown) => string;
};
const row = (name: string, commands = 1, role = "core") => ({ name, role, description: "", commands, readmodels: 0, events: 0, uses: [], usedBy: [] });
const text = `system S {}
actor U { auth: session }
actor Idle { auth: session }
service Pay-Now { kind: external }
context A {
  worker spare { kind: email }
  event lonely { id }
  U -> a(id) in Bo(id)
    --[default]--> [a-done { id }]
  U -> same(id)
    --[default]--> [same-a { id }]
  boundary Bo(id)
  a-done { id } -> mail -> b(id)
  policy Watch = a-done { id } -> guard -> b(id)
}
context B {
  U -> b(id)
    --[default]--> [b-done { id }]
  U -> same(id)
    --[default]--> [same-b { id }]
  readmodel List(id: id) = [b-done] => { id: id }
}
U -> loose(id)
  --[default]--> [loose-done { id }]
`;
const model = ev.parse(text);
const rows = ev.contexts(model);

test("a large model has two contexts and over 60 commands, read models and events", () => {
  assert.equal(isLarge([row("A", 60), row("B", 1)]), true);
  assert.equal(isLarge([row("A", 59), row("B", 1)]), false);
  assert.equal(isLarge([row("A", 90)]), false);
  assert.equal(isLarge([row("A", 90), row("(out)", 9, "")]), false, "what is outside is no context");
  assert.equal(isLarge(ev.contexts(ev.parse(fs.readFileSync(new URL("../e2e-productline/fixtures/model-large.dsl", import.meta.url), "utf8")))), true);
});

test("a model opens on its overview or on everything, and keeps the reader's choice", () => {
  const large = [row("A", 60), row("B"), row("C")];
  const small = [row("A"), row("B")];
  const names = ["a", "b", "c"];
  const kept = (rows: ContextRow[], shown: string | null, among: string[]) => shownIn(rows, names, { shown, among, names });
  assert.equal(shownIn(large, names), OVERVIEW);
  assert.equal(shownIn(small, names), EVERYTHING);
  assert.equal(kept([row("A", 90)], OVERVIEW, ["A", "B"]), EVERYTHING, "no list to leave the overview with");
  assert.equal(kept(small, "B", ["A", "B"]), "B");
  assert.equal(kept(large, EVERYTHING, ["A"]), EVERYTHING, "a model that grows stays as it is drawn");
  assert.equal(kept([row("A"), row("Bee")], "B", ["A", "B"]), "Bee", "renamed");
  assert.equal(kept(large, "D", ["A", "B", "C", "D"]), OVERVIEW, "removed");
  assert.equal(kept(small, "D", ["A", "B", "D"]), EVERYTHING);
});

test("another model pasted over the first opens as a new one, even when they share a context", () => {
  const large = [row("A", 60), row("B")];
  const was = { among: ["A", "B"], names: ["a", "b"] };
  assert.equal(shownIn(large, ["x", "y", "a"], { ...was, shown: EVERYTHING }), OVERVIEW);
  assert.equal(shownIn(large, ["x", "y", "a"], { ...was, shown: "A" }), OVERVIEW);
  assert.equal(shownIn(large, ["x", "y"], { shown: EVERYTHING, among: [], names: [] }), OVERVIEW, "over nothing");
  assert.equal(shownIn(large, ["a", "x"], { ...was, shown: "A" }), "A", "half of it was there: an edit");
  assert.equal(shownIn(large, ["a"], { ...was, shown: "A" }), "A", "a part was deleted");
  const billing = ev.parse(fs.readFileSync(new URL("../../../eventline/examples/billing.dsl", import.meta.url), "utf8"));
  const shop = ev.parse(fs.readFileSync(new URL("../e2e-productline/fixtures/model-large.dsl", import.meta.url), "utf8"));
  const [before, now] = [billing, shop].map((m) => ({ rows: ev.contexts(m), names: statementNames(m) }));
  assert.ok(contextsIn(before.rows).some((c) => contextsIn(now.rows).includes(c)));
  assert.equal(shownIn(now.rows, now.names, { shown: EVERYTHING, among: contextsIn(before.rows), names: before.names }), OVERVIEW);
});

test("what is in no context has a name for people and is no context to draw", () => {
  assert.deepEqual(contextsIn(rows), ["A", "B"]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => titleOf(r.name, rows)), ["A", "B", "Outside any context"]);
});

test("a line belongs to the context of its statement, or opens one", () => {
  const at = (words: string) => contextAt(model, text.split("\n").findIndex((l) => l.includes(words)) + 1);
  assert.equal(at("[same-a"), "A");
  assert.equal(at("event lonely"), "A");
  assert.equal(at("worker spare"), "A");
  assert.equal(at("readmodel List"), "B");
  assert.equal(at("context B"), "B");
  assert.equal(at("U -> loose"), undefined);
  assert.equal(at("actor U"), undefined);
});

test("names that start with the letters come first, eight at most", () => {
  assert.deepEqual(matches(["reopen", "Open", "close", "opened"], "OPEN"), ["Open", "opened", "reopen"]);
  assert.equal(matches(Array.from({ length: 20 }, (_, i) => `n${i}`), "n").length, 8);
  assert.deepEqual(matches(["a"], "z"), []);
});

test("names are completion's, with the workers and policies, each once", () => {
  assert.deepEqual(namesOf(model, [{ label: "a" }, { label: "mail" }]), ["a", "mail", "Watch", "guard"]);
});

test("the place of each name is a box or a group the engine draws there", () => {
  const drawn = (name: string) => {
    const place = placeOf(model, name, ev.contextOf(model, name), rows)!;
    const svg = ev.render(model, place.diagram, "svg", "dark", { showUnused: true, profile: "core", ...(place.context && { context: place.context }) });
    assert.ok(svg.includes(`data-id="${place.id}"`), `${name} at ${place.id}`);
    return [place.context, place.line && text.split("\n")[place.line - 1].trim().split(/[ (]/).slice(0, 3).join(" ")];
  };
  assert.deepEqual(drawn("a"), ["A", "U -> a"]);
  assert.deepEqual(drawn("same"), ["A", "U -> same"]);
  assert.deepEqual(drawn("List"), ["B", "readmodel List id:"]);
  assert.deepEqual(drawn("Bo"), ["A", "boundary Bo id)"]);
  assert.deepEqual(drawn("Watch"), ["A", "policy Watch ="]);
  assert.deepEqual(drawn("guard"), ["A", "policy Watch ="]);
  assert.deepEqual(drawn("mail"), ["A", "a-done { id"]);
  assert.deepEqual(drawn("b-done"), ["B", undefined]);
  assert.deepEqual(placeOf(model, "lonely", "A", rows), { id: "evt:lonely", diagram: "eventmodel", context: "A", line: 7 }, "the engine draws no event that nothing records or uses");
  assert.deepEqual(drawn("loose"), ["", "U -> loose"]);
  assert.deepEqual(drawn("U"), ["A", "U -> a"]);
  assert.deepEqual(drawn("Idle"), ["", "actor Idle {"]);
  assert.deepEqual(drawn("Pay-Now"), ["", "service Pay-Now {"]);
  assert.equal(placeOf(model, "nobody", "", rows), null);
});

test("a name is drawn here with its lines, or as an event of another context", () => {
  const place = { id: "cmd:b", diagram: "eventmodel" as const, context: "B" };
  const box = (kind: string, lines: [number, number][] = []) => ({ id: "cmd:b", kind, label: "b", lines });
  assert.equal(drawnHere(place, box("command", [[1, 2]]), "eventmodel", "B"), true);
  assert.equal(drawnHere(place, box("command"), "eventmodel", "A"), false);
  assert.equal(drawnHere(place, box("event"), "eventmodel", "A"), true);
  assert.equal(drawnHere(place, undefined, "eventmodel", "B"), true, "hidden here, as a loose end is");
  assert.equal(drawnHere(place, undefined, "eventmodel", "A"), false);
  assert.equal(drawnHere(place, undefined, "eventmodel", EVERYTHING), true);
  assert.equal(drawnHere(place, undefined, "flow", EVERYTHING), false);
  assert.equal(drawnHere(place, undefined, "eventmodel", OVERVIEW), false);
});

test("a selected box is followed to its new name only in the same place", () => {
  const box = (id: string) => ({ id, kind: "command", label: id, lines: [] });
  assert.equal(keptBox([box("a")], [box("b")], true, "a"), "b");
  assert.equal(keptBox([box("a")], [box("b")], false, "a"), null);
  assert.equal(keptBox([box("a")], [box("a")], false, "a"), "a");
  assert.equal(keptBox([], [box("a")], true, null), null);
});
