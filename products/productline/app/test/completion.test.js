// Spec 079: productline checks a model with the published eventline-axi, while completion's words come from the workspace, so each word must work there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import eventline from "eventline-axi";
import { ANNOTATIONS } from "frontline-axi/annotations";

const workspace = (file) => createRequire(import.meta.url)(new URL(file, new URL("../../../eventline/", import.meta.url)).pathname);
const { ANNOTATION_TABLE, KEYWORDS } = workspace("lib/keywords.js");
const { EXPLANATIONS } = workspace("lib/explanations.js");
const filled = workspace("test/fixtures/annotation-forms.js");

const VIEW = "readmodel V(id) = [went*(id)] => {\n  n: count(went*(id))\n}";
const ON = {
  command: (a) => `u -> act(id) ${a}\n  on [went*(id)]\n  --[default]--> [went { id }]`,
  view: (a) => `readmodel W(id) = [went*(id)] => { id } ${a}`,
  policy: (a) => `went { id } ${a}\n  -> w -> go(id)`,
  boundary: (a) => `boundary B(id) ${a}`,
  event: (a) => `event left { id } ${a}`,
  context: (a) => `context C ${a} {\n  description: x\n}`,
  actor: (a) => `actor a ${a}`,
  service: (a) => `service s ${a}`,
  worker: (a) => `worker k { concurrency: 1 } ${a}`,
  read: (a) => `u -> act(id)\n  from [V(id) ${a}]\n  --[default]--> [went { id }]`,
  recorded: (a) => `u -> act(id)\n  --[default]--> [went { id } ${a}]`,
};

test("every annotation completion offers is one the published eventline knows, on each thing it goes on", () => {
  for (const [name, { on }] of Object.entries(ANNOTATION_TABLE)) {
    for (const element of on) {
      const text = `u -> go(id) @position\n  --[default]--> [went { id }]\n${VIEW}\n${ON[element](`@${filled(name)}`)}\n`;
      const found = eventline.check(eventline.parse(text)).filter((f) => f.rule === "unknown-annotation");
      assert.deepEqual(found, [], `@${name} on ${element}`);
    }
  }
});

test("every sentence describes a word the published eventline takes", () => {
  for (const word of Object.keys(EXPLANATIONS.annotations)) assert.ok(ANNOTATION_TABLE[word], `@${word}, checked above`);
  for (const word of Object.keys(EXPLANATIONS.keywords)) {
    const { setup = "", sample, declares } = KEYWORDS.find((k) => k.word === word);
    const model = eventline.parse(`${setup}${setup && "\n"}${sample}\n`);
    assert.deepEqual(eventline.check(model).filter((f) => f.severity === "error"), [], word);
    const made = declares.split(".").reduce((at, key) => at?.[key], model);
    assert.ok(Array.isArray(made) ? made.length : made, word);
  }
});

test("frontline's annotations go on what eventline's extensions can name", () => {
  for (const a of ANNOTATIONS) for (const element of a.on) assert.ok(ON[element], a.name);
});
