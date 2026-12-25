import { test } from "node:test";
import assert from "node:assert/strict";
import { createParseCache } from "../src/lib/model/parse-cache.ts";

test("each text is parsed once while it is one of the last two, and its error is rethrown", () => {
  const calls: string[] = [];
  const parse = createParseCache((text: string) => {
    calls.push(text);
    if (text === "bad") throw new Error("bad (line 1)");
    return { text };
  });
  const a = parse("a");
  assert.equal(parse("a"), a);
  assert.throws(() => parse("bad"), /line 1/);
  assert.throws(() => parse("bad"), /line 1/);
  assert.equal(parse("a"), a);
  assert.deepEqual(calls, ["a", "bad"]);
  parse("c"); // a was asked last, so bad is dropped
  parse("a");
  assert.deepEqual(calls, ["a", "bad", "c"]);
  assert.throws(() => parse("bad"));
  assert.deepEqual(calls, ["a", "bad", "c", "bad"]);
});
