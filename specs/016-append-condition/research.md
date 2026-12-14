# Research: append conditions

## R1: Annotations, not a clause

`parseAnnotations` already reads `@append(#pair, today)` as `{ _: ['#pair', 'today'] }` and `@conflict(retry=3)` as `{ retry: '3' }`, after a command's parameters and `in` clause and before `on [...]`.
So the notation needs no new grammar, and the playground, app editor and docs site grammar already color both, because they color every `[@#]name` token.
Alternative rejected: a clause after `on [...]`, which would add grammar for no new meaning (owner answer to Q1).

## R2: Where the forms are checked

`appendFrom(ann, line)` and `conflictFrom(ann, line)` in `lib/parser.js` read the raw annotation, delete it from `annotations`, and return the parsed value or nothing.
A repeated annotation reaches them as a list, because `parseAnnotations` turns a repeated name into one; that is the "more than one" parse error.
`@append` must be an object with a non-empty `_` and no keys; each name must match `#?[A-Za-z_][\w-]*`, which admits event names with hyphens and refuses `#pair: x`.
`@conflict` must be `{ _: ['fail'] }` or `{ retry: N }` with N a positive whole number, converted to a number; `true` (bare), `{ _: ['retry'] }`, both forms, and any other key or word are parse errors.
Errors name the allowed forms, on the command's line, as #84's tag errors do.

## R3: The boundary's events

Nothing in the model lists a boundary's events today; the board's boundary groups draw the events each command in the boundary records.
`Model.boundaryEvents(model)` uses the same meaning: for each boundary name, the event types recorded, through `Model.recordings`, by any command that states it.
Naming the boundary in `@append` covers the command's `on` facts of those events (owner decision); the boundary's own events are covered by meaning, and no output shows them.

## R4: One coverage resolver

`Model.appendCoverage(cmd, boundaryEvents)` returns `null` with no written `@append`, else `{ covered: Set<onFact>, unknown: [name], shared: [alias] }`.
Resolution per name: `#tag` covers every fact whose `tags` holds that name; a bare name is the boundary when it equals `cmd.boundary.name`, else the facts with that alias (one: covered; several: `shared`), else every fact of that event; nothing selected: `unknown`.
The rules read `unknown`, `shared` and the left-out facts; the board reads the left-out facts.
Alternative rejected: storing coverage on the parsed command, which would put derived data in `parse -f json` and break FR-005's "only what is written".

## R5: Guards

`guard-outside-append` reuses `names(guard, word)` from `lib/rules/core.js`, the whole-word test `lagging-guard` uses, so `request` does not match inside `request-logged`.
For each branch with a guard and each left-out fact, the guard is reported once per item when it names the fact's alias, or its event name, so a guard that counts an event read by facts on both sides is reported.
Items are deduplicated per guard by their key (alias, else event name).
`--[default]-->` and `--[always]-->` have no guard and are skipped.

## R6: Finding counts for `unknown-append-item`

Checked in order, per command with `@append` or `@conflict`: reads nothing (no `on` fact, no boundary) gives one finding and stops; else `@conflict` with no condition (no tag query, no boundary, no `@append`) gives one; then one per unknown name and one per shared alias.
Severity error, as `unknown-boundary`, because the condition then protects nothing the modeler meant.

## R7: Scope rules

`statesScope(cmd) = hasTagQuery(cmd) || Boolean(cmd.append)`.
`command-boundary` fires only for a command with no boundary that does not state a scope; `boundaries` fires only when no boundary is declared and no command states a scope.
The reworded messages change `validate` output for models that get these findings, so the guarantee goldens holding them are regenerated on purpose, as #84 did.

## R8: Board grouping

`commandGroups` merges lines that share an actor and command name and spreads `annotations`, so a later line's annotation overwrites an earlier one's.
The group gains `outside: Set<onFact>`, filled per line from that line's coverage, and `appendNotes: []`, one per line that writes `@append` or `@conflict`, deduplicated, in source order.
`decideLabel(f, outside)` takes the flag as a second argument (default `false`), so existing calls and tests keep their results; `placeDecides` passes `g.outside.has(f)`.
`checkLabel(h, f, outside)` adds ` (not in append)`.
`commandNotes` appends `g.appendNotes` after `translates`, `checks` and `rejects`.

## R9: Mermaid and DOT

Both exports print edge labels and drop node notes today, so they show `not in append` on decides-from edges and no append note.
`#` in a written `@append` name never reaches an edge label, so no new escaping is needed.

## R10: Accepting a narrowing

`@accept(rule="guard-outside-append", reason="...")` works through the existing accept mechanism once the rule is in the catalogue; no new code.
