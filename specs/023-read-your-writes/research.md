# Research: read-your-own-writes with positions

## R1: Parse `@position`

Decision: `positionFrom(ann, line)` takes `position` with #85's `takeOnce`, which reports a second `@position`; a bare `@position` parses as `true`, so any other value, including `@position()` (parsed as `{}`) and `@position(x)`, is a `ParseError` on the command's line: `Write @position with no arguments`.
Rationale: the annotation parser already gives `true` for a bare annotation and an object for any parentheses, so one test covers FR-002.

## R2: Parse `@awaits`

Decision: `awaitsFrom(ann, line)` takes `awaits` with `takeOnce` and parses only its `raw` text from #87: no `raw` (a bare `@awaits`) or an empty `raw` is an error; a `"` gives a quote message; a top-level `=` gives a key message; the text is split on `,`, each part trimmed must match `RETURN_NAME` (`^[A-Za-z_][\w-]*$`), an empty part is an empty-name error, and a repeated name is an error.
Every message starts with `Write the wait once as @awaits(command, ...), plain command names separated by ,` and is on the read model's line.
Rationale: `raw` hides nothing the general parser would split, key or unquote (FR-006); `takeOnce` is generic over the annotations object, so it works for a read model too.
Alternative considered: reading the parsed `{ _: [...] }` value; rejected because it has already unquoted and split.

## R3: What a line records and returns

Decision: `Model.recordedEvents(cmd)` returns the set of events of every non-refusing branch's emits, plus the `always` emits when at least one branch does not refuse: exactly #87's `unknownReturns` set, moved into the model so both rule groups share it.
`Model.returnsPosition(cmd)` is `!!cmd.position && Model.recordedEvents(cmd).size > 0`, which is FR-003's "states `@position` and some branch records at least one event".
Rationale: one definition for `unknown-return`, `unknown-await` and `unrelated-await` (D6).

## R4: `responseOf` with a position

Decision: after the reject test, `pos` is `{ position: true }` when `cmd.position` and the branch's own emits or the `always` emits are not empty, else `null`; a found alternative returns `{ alternative, emission, ...pos }`, and no alternative returns `pos`.
So a non-refusing branch that records nothing answers `null` (D5), a refusing branch answers `{ reject }`, and a command without `@position` answers as today.

## R5: `unknown-await` and `unrelated-await`

Decision: `awaitIssues(model)` returns `[]` at once when no read model has `awaits`; otherwise it builds a map from command name to its lines once, then for each read model and each name: no lines gives `unknown-await` "no command is named X"; no line with `Model.returnsPosition` gives `unknown-await` "X returns no position" (with "because it never records" when some line states `@position`); else, when no event in the union of `Model.recordedEvents` over the lines of that name is among the read model's source names, `unrelated-await` names X, the read model and its source events.
Rationale: names cover every actor and line (spec Edge Cases); `unknown-await` short-circuits `unrelated-await` (FR-008).

## R6: Board and listings text

Decision: `Model.responseText(cmd, alternatives = Model.returnsText(cmd))` returns `alternatives + ' + position'` when both, `alternatives` alone, `'position'` alone, or `''`.
`commandGroups` builds `returns ${Model.responseText(cmd, clip(Model.returnsText(cmd), 40))}` when `cmd.returns || cmd.position`, so only the alternatives are clipped.
`viewNotes` pushes `awaits ${clip(view.awaits.join(', '), 40)}` after the `from` and `read in` notes.
`Model.showsReturns(model)` is `model.commands.some((c) => c.returns || c.position)`.

## R7: Highlighting

Decision: no change; the playground, app editor and docs site grammar already color every `[@#]name` token, as #85 and #87 found; a test asserts `@position` and `@awaits` are colored (FR-012).
