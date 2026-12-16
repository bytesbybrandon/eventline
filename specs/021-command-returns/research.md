# Research: command responses

## R1: Read the raw text of `@returns`

Decision: `parseAnnotations` attaches the text between the parentheses, as written, to each parsed annotation value as a non-enumerable `raw` property; `returnsFrom` parses only `raw`.
Rationale: the general `parseKeyValues` splits on top-level `,`, keys `k=v` and unquotes `"..."`, so `@returns(a, b)`, `@returns(k=v)` and `@returns("a-b")` would be indistinguishable from valid forms after it runs (checklist CHK002).
A non-enumerable property is invisible to `JSON.stringify`, `Object.keys`, spreading and `assert.deepStrictEqual`, so every other annotation and every output stays byte for byte the same.
Alternatives considered: re-scanning the source from the command's line (fragile with several annotations on one line); a dedicated branch in `parseAnnotations` for `returns` only (couples the generic annotation reader to one name); changing `parseKeyValues` (changes every annotation's output).

## R2: The `@returns` grammar

Decision: split `raw` on top-level `|` with the existing `splitTop(text, '|')`; each part, trimmed, must match an event name `^[A-Za-z_][\w-]*$` or a shape `^([A-Za-z_][\w-]*)\s*\{([^{}]*)\}\s*from\s+([A-Za-z_][\w-]*)$`.
A shape's field list is split on `,`; each field must be a plain name `^[A-Za-z_][\w-]*$`, there must be at least one, and none may repeat.
Before matching, a `"` anywhere, a top-level `,` or a top-level `=` gives a targeted message (quote, comma, key), so the common mistakes say what to write instead.
Every failure is a `ParseError` on the command's line naming the allowed forms: `@returns(event | Shape { field, ... } from event)`.
A second `@returns` on one line is reported by #85's `takeOnce`.

## R3: What a branch returns

Decision: `Model.responseOf(cmd, branch)`: a branch with `reject` gives `{ reject: code }`; otherwise, for each alternative in order, the first emission of its event in `branch.emits`, else in `cmd.always.emits`, gives `{ alternative, emission }`; no match gives `null`.
Rationale: one function encodes FR-003, including the owner's call that a refusal records nothing, so `always` never counts on a refusing branch, and the drafting call that the branch's own list wins over `always`.
A conflict belongs to no branch, so `responseOf` does not model it; the docs state it (User Story 2 scenario 5).

## R4: Per command line

Decision: both rules check each entry of `model.commands`, which holds each written line as its own command, against that line's branches and `always` edge only.
Rationale: #85's `appendIssues` checks each line the same way, and the owner asked to match how the model keeps them; the board's grouping is a drawing concern.

## R5: `unknown-return`

Decision: per line, the recorded set is the events of every non-refusing branch's emits, plus the `always` emits when at least one branch does not refuse.
One error per alternative whose `event` is not in the set, naming it and listing the set (or "nothing" when the set is empty).
A shape's `from` event is its `event`, so one check covers both kinds.

## R6: `unsourced-return-field`

Decision: for each non-refusing branch, `responseOf` gives the alternative it returns and the emission that builds it; for a shape, a field is carried when the emission's `fields` hold that name (plain or computed), or, when the emission has no field list, when the event's declaration in `model.declarations` lists it.
One warning per shape and missing field, on the command's line, naming the first branch that lacks it by its guard, `default` or `always`.
Alternatives reported by `unknown-return` are never returned by any branch, so they are skipped without extra code.
It reads recordings directly and does not depend on `event-contract-mismatch`, which is an `eventmodeling` rule (checklist reviewer note).

## R7: Board note

Decision: `commandGroups` keeps `returnsNotes`, one per line that states `@returns`, in source order with repeats dropped, as `appendNotes` does; `commandNotes` appends `returns ${clip(Model.returnsText(cmd), 40)}` after the append notes.
`Model.returnsText(cmd)` joins alternatives with ` | `, a shape by its name and an event by its name.
Mermaid and DOT drop notes as today, so they do not change.

## R8: Listing columns

Decision: `triggers` and `commands` compute `const shows = model.commands.some((c) => c.returns)` once; only then add `returns` as the last field to every row and to the column list, with `Model.returnsText(cmd)` for a command row and `''` for a read model row or a command with none, unclipped.
Rationale: FR-008 and the byte-for-byte promise of FR-009; the existing CLI tests pin the current columns.

## R9: Highlighting

Decision: no change; the playground, app editor and docs site grammar already color every `[@#]name` token, as #85 found.

## R10: Public export

Decision: `lib/index.js` exports `responseOf` (the same function as `Model.responseOf`).
Rationale: FR-014; a tool reading a route needs the per-branch answer without importing internal modules; it is pure, so the browser bundle keeps working.
