# Research: stable-ids

## R1: Reading and checking the id

- Decision: `idFrom(ann, line)` in `lib/parser.js` calls `takeOnce(ann, 'id', 'Write the id once as @id(name)', line)`, then reads the value:
  `undefined` gives `{}`;
  `true` (bare) gives `@id needs a value, as in @id(pay-invoice)`;
  a string (angle brackets) gives `Write the id in parentheses, as @id(<text>)`;
  an object reads its non-enumerable `raw`, trims it, strips one pair of surrounding double quotes, and gives `@id needs a value, ...` when empty, `"<raw>" is not an id; ...` unless it matches `/^[a-z][a-z0-9-]{0,63}$/`, and `{ id }` otherwise.
- Rationale: `takeOnce` already deletes the key and throws the written-twice error in the form FR-006 asks for.
  `parseAnnotations` keeps `raw` for every parenthesised annotation, so `@id(a, b)` and `@id(key=a)` fail on their raw text rather than on a split that would hide them, as `returnsFrom` does.
  A regex with a bounded repeat is O(r) and checks the 64-character limit in the same step.
- Alternatives considered: reading `ann.id._[0]`. Rejected because it accepts `@id(a, b)` and misses `@id(key=a)`.

## R2: Which statements call idFrom

- Decision: `parseCommand` (beside `appendFrom` and `returnsFrom`), `parseView`, `parseBoundary`, `parsePolicy` (after the trigger's annotations, and after the `from [...]` list when `trigger.readModels`), `parseEventDeclaration`, `parseActor`, `parseService` and `parseContext`, each spreading the result into the statement with `Object.assign`.
- Rationale: these are every statement in FR-001; spreading `{}` adds no key, so output without `@id` is unchanged (FR-002, FR-014).
- Alternatives considered: one post-parse pass over the model. Rejected because the error must carry the statement's line at parse time and the pass would visit every statement again.

## R3: New annotation slots

- Decision:
  actors and services call `parseAnnotations(sc)` after the optional block and set `annotations` only when, after `idFrom`, keys remain;
  a context calls `parseAnnotations(sc)` between its name and `sc.expect('{', ...)` with the same rule;
  the event declaration form's lookahead in `FORMS` gains `@` so a bare name may be followed by any annotation;
  `parsePolicy`, when `trigger.readModels`, reads `parseAnnotations` again after the `from [...]` list and merges it into `policy.annotations` and `notes` before `idFrom`.
- Rationale: "No statement starts with `@`", so the new slots cannot swallow a following statement; the `FORMS` match for `context`, `actor` and `service` only needs a name, which is unchanged.
  A read-model start reads no annotations before `from` today (the trigger has no name), so merging gives one annotation set.
- Alternatives considered: always setting `annotations: {}` on actors, services and contexts. Rejected by FR-003 and FR-014 (existing JSON must not gain a key).

## R4: @id where it cannot go

- Decision: `noId(ann, line, message)` throws `ParseError(message, line)` when `'id' in ann`.
  `parseEmissions` gains an optional `onId` callback that receives the event name; its callers (command branches and `always` edge, policy rules, scenario `given` and `then`) pass the event-declaration message.
  `parseFact` and `parseFactList` gain an optional message builder; `cmd.on` passes the event-declaration message, `cmd.from` and `policy.from` pass the read-model message, and `parseView` passes the neutral source-list message.
  Callers that pass nothing keep today's behaviour.
- Rationale: `parseFact` and `parseEmissions` serve positions with different messages (FR-007), and scenario steps must not fail on anything but `@id`.
- Alternatives considered: one message for every position. Rejected by the spec review; it pointed read-model positions at a nonexistent event declaration.

## R5: Element identity and the id map

- Decision: `idElements(model)` returns, in source order, one entry per block that can carry an id: `{ kind, key, name, line, id }`, where `key` follows FR-010 (`context\0name` for commands, boundaries and read models, the lower-cased name for actors and services, the name for contexts, the declaration name for events, the statement index for policies).
  `idIssues` walks it once: a Map from `kind\0key` to the element's first block and its ids in written order (for `id-conflict`), and a Map from id to its users, each user being the first block of an element that writes it (for `duplicate-id`).
- Rationale: the board merges command blocks by name within one context, and `signatureIssues` keys commands by `context\0name`; the spec extends that scope to boundaries and read models (FR-010).
  Two Maps give O(s) time with no sort; source order comes from the walk.
- Alternatives considered: grouping with nested loops. Rejected for O(s²).

## R6: Coverage

- Decision: `idCoverage(model)` in `lib/rules/profile.js` groups `idElements(model)` by `kind\0key`, marks an element as having an id when any block writes one, and per kind with both kinds of element reports `<n> of <total> <plural> have no id, starting with <user> (line <line>)` at the first block of the first element without one, with `has` when `<n>` is 1.
- Rationale: `slice-no-scenario` is the existing counting rule in the same file and the same message shape; `eventmodelingIssues` runs under eventmodeling, slicerm and workshop, as the owner chose.
- Alternatives considered: a separate profile switch. Rejected by the owner's Q2 answer.

## R7: Events in the output

- Decision: `Model.finalize` adds `if (d.id) e.declared.id = d.id;` after the tags line.
- Rationale: declarations never reach JSON on their own; `events[].declared` is where FR-001 puts the id.

## R8: Effect on existing rules

- Decision: no change to `confidence-placement`; it already reads every policy's `annotations`, so a read-model start with `@confidence` is reported.
  `@confidence` and `@accept` on actors, services and contexts stay unchecked (spec Edge Cases).
- Rationale: FR-005 of spec 042 lists the statements; widening it is follow-up work.

## R9: Compatibility proof

- Decision: before the first code change, save `parse -f json` and `validate -f json` for every file in `examples/` and `site/examples/` from main; the test compares the branch's output byte for byte, and the guarantee goldens stay unregenerated.
- Rationale: FR-014 and SC-002 need a byte-identical check, not a reading.

## R10: Performance and bundle

- Decision: run `node scripts/bench.js` three times before and after, at a quiet time the team lead clears, and report medians; measure `zlib.gzipSync` of `site/eventline.js` after the build.
- Rationale: `lib/parser.js` and `lib/rules/` are P0; the bundle has 3,996 bytes of headroom, and the new code is expected to cost a few hundred gzip bytes.
