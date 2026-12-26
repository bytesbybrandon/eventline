// Spec 078 FR-006, FR-012, FR-015, FR-017: the choices of the drawing, on the engine the app ships.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import eventline from "eventline-axi";
import { DIAGRAMS, diagramsOf, engineOptions, fileName, isEmpty, linkedBox, safeHref, shownDiagram } from "../src/lib/model/board-view.ts";

const root = new URL("../../../eventline/", import.meta.url);
const playground = fs.readFileSync(new URL("site/playground.js", root), "utf8");
const ev = eventline as unknown as { KINDS: string[]; parse: (t: string) => never; render: (m: unknown, k: string, f: string, t: string, o: unknown) => string };

test("the four diagrams are the engine's, in its order, with eventline's reasons", () => {
  assert.deepEqual(DIAGRAMS.map((d) => d.kind), ev.KINDS);
  const none = diagramsOf(ev.parse("A -> open(id)\n  --[default]--> [opened { id }]\n"));
  assert.deepEqual(none.map((d) => !d.reason), [true, true, false, false]);
  for (const d of none) if (d.reason) assert.ok(playground.includes(d.reason), d.reason);
  const all = ev.parse("context C {\n  A -> open(id)\n    --[default]--> [opened { id }]\n}\nflow F { open, opened }\n");
  assert.ok(diagramsOf(all).every((d) => !d.reason));
  assert.equal(shownDiagram("flow", all), "flow");
  assert.equal(shownDiagram("flow", ev.parse("A -> open(id)\n  --[default]--> [opened { id }]\n")), "eventmodel");
});

test("options and file names are eventline's", () => {
  assert.deepEqual(engineOptions(true, "", false, "core"), { showUnused: true, profile: "core" });
  assert.deepEqual(DIAGRAMS.map((d) => fileName(d.kind)), ["event-model.svg", "context.svg", "context-map.svg", "flow.svg"]);
  assert.ok(isEmpty(ev.parse("system A {}\n")));
  assert.ok(!isEmpty(ev.parse("A -> open(id)\n  --[default]--> [opened { id }]\n")));
});

test("one context and links exclude each other, as the engine asks", () => {
  assert.deepEqual(engineOptions(false, "A", true, "core"), { showUnused: false, profile: "core", context: "A" });
  assert.equal(engineOptions(false, "", true, "core").links, true);
  const m = ev.parse("context A {\n  U -> a(id)\n    @link(url=\"https://example.com/a\")\n    --[default]--> [a-done { id }]\n}\ncontext B {\n  U -> b(id)\n    --[default]--> [b-done { id }]\n}\nflow F { b, b-done }\n");
  for (const links of [true, false]) for (const context of ["A", ""]) ev.render(m, "eventmodel", "svg", "dark", engineOptions(false, context, links, "core"));
  const hrefs = [...ev.render(m, "eventmodel", "svg", "dark", engineOptions(false, "", true, "core")).matchAll(/class="lnk-badge" href="([^"]*)"/g)].map((x) => x[1]);
  assert.deepEqual(hrefs.map(linkedBox).map((to) => to?.node), ["actor:u", undefined, "actor:u", "flow:F:1"]);
  assert.ok(hrefs.every(safeHref) && hrefs.includes("https://example.com/a"));
  assert.deepEqual(linkedBox("./context-map.svg"), { diagram: "contextmap", node: null });
  assert.equal(linkedBox("#d=flow"), null);
});

test("safeHref is eventline's rule", () => {
  const original = new Function(`${/const safeHref = .*/.exec(playground)![0]}\nreturn safeHref;`)();
  for (const href of ["https://a.b", "HTTP://a", "/x", "./x", "../x", "#x", "javascript:alert(1)", " \u0001javascript:x", "data:text/html,x", "mailto:x", " https://x", ""]) assert.equal(safeHref(href), original(href), href);
});

test("one parsed model serves every diagram: rendering leaves it as a fresh parse", () => {
  for (const f of fs.readdirSync(new URL("examples/", root)).filter((n) => n.endsWith(".dsl"))) {
    const text = fs.readFileSync(new URL(`examples/${f}`, root), "utf8");
    const model = ev.parse(text);
    for (const d of diagramsOf(model)) if (!d.reason) for (const loose of [false, true]) ev.render(model, d.kind, "svg", "dark", engineOptions(loose, "", false, "core"));
    assert.deepEqual(model, ev.parse(text), f);
  }
});
