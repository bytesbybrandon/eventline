// Spec 078 FR-044: what the panel under the drawing says about a name.
import { test } from "node:test";
import assert from "node:assert/strict";
import eventline from "eventline-axi";
import type { Drawable } from "../src/lib/model/board-view.ts";
import { factsOf } from "../src/lib/model/name-facts.ts";

const model = (eventline as unknown as { parse: (t: string) => Drawable }).parse(`actor U { auth: session }
context A {
  U -> open(id) in Bo(id)
    --[it is open]--> reject ALREADY_OPEN
    --[default]--> [opened { id }]
  U -> close(id) on [opened(id)] from [List(id)]
    --[default]--> [closed { id }]
  readmodel List(id: id) = [opened, closed] => { id: id }
  opened { id } -> mail -> send(id)
  policy Watch = closed { id } from [List(id)] -> guard -> send(id)
  every 1 hours -> sweep -> close(id)
  event lonely { id }
}
context B {
  U -> open(id)
    --[default]--> [b-opened { id }]
}
`);
const facts = (name: string, line?: number) => factsOf(model, name, line).map(([words, names]) => [words, ...names].join(" "));

test("a command says what it is built from, records, refuses with and what follows", () => {
  assert.deepEqual(facts("open"), ["Records opened", "Refuses with ALREADY_OPEN", "Followed by close List mail"]);
  assert.deepEqual(facts("close"), ["Built from List opened", "Records closed", "Followed by List Watch"]);
  assert.deepEqual(facts("open", 15), ["Records b-opened"], "two with one name are told apart by line");
});

test("a read model, an event, a worker, a policy and an actor", () => {
  assert.deepEqual(facts("List"), ["Built from opened closed", "Followed by close Watch"]);
  assert.deepEqual(facts("opened"), ["Recorded by open", "Followed by close List mail"]);
  assert.deepEqual(facts("lonely"), ["Nothing in the model records it"]);
  assert.deepEqual(facts("mail"), ["Runs after opened", "Followed by send"]);
  assert.deepEqual(facts("Watch"), ["Runs after closed", "Built from List", "Followed by send"]);
  assert.deepEqual(facts("sweep"), ["Runs every 1 hours", "Followed by close"]);
  assert.deepEqual(facts("U"), ["Sends open close"]);
  assert.deepEqual(facts("nobody"), []);
});
