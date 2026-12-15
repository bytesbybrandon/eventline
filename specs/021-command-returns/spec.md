# Feature Specification: Declare what a command returns to its caller

**Feature Directory**: `specs/021-command-returns`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #87 (https://github.com/bytesbybrandon/eventline/issues/87): Declare what a command returns to its caller."
The write side knows its result at once: which branch fired and which events it recorded.
Returning those to the caller is how a swiper sees "It's a match" instantly, without waiting for a read model to catch up.
Today a command cannot say what it returns; only read models have `@query(returns=...)`.
This ticket lets a command declare what its caller receives, as a recorded event or a named shape built from one, and checks that the response is one the command can produce.
The ticket's example event `match-created` is the `pair-matched` event of the dating model in [specs/016-append-condition](../016-append-condition/spec.md); this spec reuses that model.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Declare what a command returns (Priority: P1)

A modeler of a dating app says the swipe command returns the match to the swiper when the swipe makes one, and the plain swipe otherwise, so the app can show "It's a match" from the write's own result.
The parsed command holds its declared response.

**Why this priority**: This is the feature; without it a model cannot state what a caller receives from a write.

**Independent Test**: Parse the dating model below and confirm the command's declared response; confirm it through `validate`, the board, `triggers`, `commands` and `parse -f json`.

```text
// fragment: dating swipe
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right)
  @trigger(type=endpoint, name="SwipeApi", route="POST /swipes")
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]
```

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the command holds `returns: [{ shape: 'Match', fields: ['swiperId', 'targetId'], event: 'pair-matched' }, { event: 'swiped-right' }]`, and `annotations` holds no `returns` entry.
2. **Given** a command with no `@returns`, **When** it is parsed, validated and drawn, and `triggers` and `commands` run, **Then** every output is byte for byte the same as today.
3. **Given** a malformed `@returns`, as FR-002 lists, **When** the model is parsed, **Then** parsing fails on the command's line, naming the allowed forms.
4. **Given** the model above, **When** `parse -f json` runs, **Then** the command carries its response at `commands[].returns` in the shape of scenario 1.

---

### User Story 2 - Know what the caller gets on every outcome (Priority: P1)

A reader of the swipe command can tell what the caller receives on each of its four outcomes: the match branch, the default branch, `reject DAILY_LIMIT`, and a conflict once its retries run out.

**Why this priority**: A response that holds on one branch and not another is the main way a declared response can mislead the app that relies on it.

**Independent Test**: For the dating model, read what each outcome returns from the docs' rules in FR-003 and the parsed model.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** the match branch runs, **Then** the caller receives `Match { swiperId, targetId }`, built from the `pair-matched` it recorded, because that is the first alternative the branch recorded.
2. **Given** the dating model, **When** the default branch runs, **Then** the caller receives `swiped-right`, because the branch did not record `pair-matched`.
3. **Given** a command with `@returns(pair-matched)` whose default branch records only `swiped-right`, **When** the default branch runs, **Then** the caller receives nothing.
4. **Given** the dating model, **When** `reject DAILY_LIMIT` runs, **Then** the caller receives the code `DAILY_LIMIT`, without any declaration.
5. **Given** a command with `@conflict(fail)`, or a retry bound that runs out, **When** its write fails, **Then** the caller receives the conflict, without any declaration.

---

### User Story 3 - Be told when a response cannot be produced (Priority: P1)

A modeler declares a response the command cannot produce, and `validate` reports it.

**Why this priority**: The issue asks for this check: the returned event is one the command can record, and returned fields are supplied.

**Independent Test**: Validate one model per mistake below and confirm exactly one finding on the command's line.

**Acceptance Scenarios**:

1. **Given** `@returns(match-created)` on a command no branch of which records `match-created`, **When** the model is validated, **Then** one `unknown-return` error on the command's line names `match-created` and the events the command records.
2. **Given** `@returns(Match { matchId } from pair-matched)` where every branch that records `pair-matched` records it without `matchId`, **When** the model is validated, **Then** one `unsourced-return-field` warning on the command's line names `matchId`, `Match` and `pair-matched`.
3. **Given** `@returns(Match { swiperId } from match-created)` where no branch records `match-created`, **When** the model is validated, **Then** one `unknown-return` error is reported and no `unsourced-return-field` warning for that alternative.
4. **Given** the dating model as written, **When** it is validated, **Then** no `unknown-return` or `unsourced-return-field` finding is reported, and only the accepted `guard-outside-append` finding from #85 is listed.
5. **Given** a response naming an event recorded only by the command's `--[always]-->` edge, **When** the model is validated, **Then** no `unknown-return` finding is reported.

---

### User Story 4 - See a response on the board and on routes (Priority: P2)

A reader opens the board and sees what a command returns, without reading the source; a tool that lists a command's route sees what that route returns.

**Why this priority**: The issue asks how routes and the board show a response.

**Independent Test**: Draw the board for the dating model and inspect the swipe command box; run `triggers` and `commands` on it, in TOON, text and JSON.

There is no separate routes output in the CLI today.
A route is written as `@trigger(type=endpoint, route="POST /swipes")` on a command, listed by the `triggers` command, and checked by `trigger-route` (core) and `route-duplicate` (`--profile slicerm`).
SliceRM reads the model through the library, so it sees a response through the parsed command and `parse -f json`.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** the board is drawn, **Then** the swipe command has the note `returns Match | swiped-right` after its `rejects` and `append` notes.
2. **Given** the dating model, **When** `triggers` runs, **Then** each row gains a last column `returns`, which reads `Match | swiped-right` on the `SwipeApi` row and is blank on rows of commands with no response and of read models.
3. **Given** the dating model, **When** `commands` runs, **Then** each row gains a last column `returns`, which reads `Match | swiped-right` for `swipeRight` and is blank for commands with no response.
4. **Given** a model where no command declares `@returns`, **When** any diagram is drawn or `triggers` or `commands` runs, **Then** the output is byte for byte the same as today, with no `returns` column.

---

### User Story 5 - Read about responses in the docs (Priority: P3)

The docs explain how a command declares what it returns, what each outcome returns, and the new checks.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the section and run its example through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up Commands, **Then** the response is explained with a working example that parses and checks.

---

### Edge Cases

- A branch that records none of the alternatives, such as the default branch under `@returns(pair-matched)`: the caller receives nothing; `validate` does not report it.
- A branch that records several alternatives: the caller receives the first in the written order, so the match branch, which records both `swiped-right` and `pair-matched`, returns `Match`.
- An `--[always]-->` event: it is recorded with whichever branch runs, so it counts as recorded by every branch that does not refuse, for both `unknown-return` and `unsourced-return-field`.
- A command whose every branch refuses: it records nothing, so each event alternative gets an `unknown-return` error.
- A command that records the shape's event on several branches with different payloads: `unsourced-return-field` reports a field only when no recording of that event on the command carries it, so the check passes if any recording supplies it.
- The same event named twice, such as `@returns(pair-matched | pair-matched)`: allowed; the second alternative is never chosen, and `validate` does not report it.
- An alternative naming an event recorded under a different payload than its declaration: `event-contract-mismatch` already covers the recording; `unsourced-return-field` reads the recording's own fields.
- A command written twice with the same actor and name, which the board joins into one box: each line keeps its own `@returns`; the box shows one `returns` note per line that states one, in source order, with repeats dropped, as #85 does for append notes; `triggers` and `commands` already list each line as its own row.
- A policy rule that calls a command: the policy is the caller; this ticket does not model what a policy does with the response.
- A read model's `@query(returns=one|list|page)` keeps its meaning; `@returns` is valid only on a command, and on a read model, policy or boundary it stays an ordinary annotation, as today.
- A refusal or a conflict named in `@returns`, such as `@returns(pair-matched | DAILY_LIMIT)`: `DAILY_LIMIT` is read as an event name, and `unknown-return` reports it, because codes and conflicts are returned without being declared.

## Clarifications

### Session 2026-12-14

- Q: What is the syntax: a command annotation or a per-branch response? → A: A command annotation, named `@returns`, listing ordered alternatives separated by `|`: `@returns(pair-matched | swiped-right)`. The caller receives the first alternative the branch that ran recorded; a branch that recorded none returns nothing. The name `@returns` is kept although `returns` means `one`, `list` or `page` on a read model's `@query`, because a command has no `@query`.
- Q: What may a response name? → A: A recorded event, or a named shape built from a recorded event's fields: `Match { swiperId, targetId } from pair-matched`.
- Q: How does a response relate to reject codes and conflicts? → A: Implicitly: a refusing branch always returns its reject code, and `@conflict(fail)` or an exhausted retry returns the conflict. Neither is declared in `@returns`.
- Q: What does `validate` check? → A: Two core rules: `unknown-return` at error, an alternative whose event no branch of the command records, counting `--[always]-->`; and `unsourced-return-field` at warn, a shape field that no recording of the shape's event on that command carries. The source of a field is the recording's emission payload only.
- Q: How do routes and the board show a response? → A: The board adds a command note `returns ...` after the `rejects` and `append` notes. `triggers` and `commands` gain a `returns` column only when some command in the model declares a response, so outputs of models without one do not change. `parse -f json` carries the response for tools such as SliceRM.
- Q: Smaller calls made in drafting, to confirm in spec review → A: A shape field is a plain name, not a computed `name: expression`. The board and the columns show a shape by its name and an event by its name, joined with ` | `. A recording with no field list, such as `[pair-matched]`, carries the fields of the event's declaration when it has one, else no fields. A repeated alternative is allowed and not reported. A step scenario gains no `then returns ...` form.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept a response on a command as the annotation `@returns(alternative | alternative ...)`, one or more alternatives separated by `|`. An alternative is an event name, such as `pair-matched`, or a named shape `Name { field, ... } from event`, such as `Match { swiperId, targetId } from pair-matched`, whose fields are plain names separated by `,`.
- **FR-002**: `@returns` with no alternative, an empty alternative such as `@returns(a | )`, a shape with no `from event`, a shape with no fields, a field that is not a plain name, an alternative that is not a name or a shape, and more than one `@returns` on one command line MUST be parse errors on the command's line, naming the allowed forms.
- **FR-003**: The response's meaning MUST be: when a branch records events, the caller receives the first alternative, in written order, whose event that branch records, counting the command's `--[always]-->` events; a shape is built from the fields of that recording; when the branch records none of them, the caller receives nothing. A branch that refuses with `reject CODE` returns `CODE`, and a failed write under `@conflict(fail)` or after an exhausted `@conflict(retry=N)` returns the conflict; neither is declared in `@returns`.
- **FR-004**: The parser MUST take `returns` out of a command's `annotations`, as #85 takes `append` and `conflict`, and store it as `returns`, a list in written order of `{ event }` for an event and `{ shape, fields, event }` for a shape, with `fields` a list of names. `parse -f json` MUST carry it at `commands[].returns`. A command without `@returns` MUST have no `returns` key, so `parse` output is unchanged. `@returns` on a read model, policy or boundary is not parsed by this ticket and stays in its `annotations`.
- **FR-005**: `validate` MUST report, with a new core rule `unknown-return` at error, on the command's line, once per alternative whose event no branch of the command records and its `--[always]-->` edge does not record, naming the event and listing the events the command records.
- **FR-006**: `validate` MUST report, with a new core rule `unsourced-return-field` at warn, on the command's line, once per shape and field, a field that no recording of the shape's event on that command carries, naming the field, the shape and the event. A recording carries its plain and computed field names; a recording with no field list carries its event declaration's fields, or none when the event is not declared with fields. An alternative already reported by `unknown-return` is not checked.
- **FR-007**: The board MUST give a command that states `@returns` a note after today's `translates`, `checks`, `rejects` and `append` notes: `returns` followed by its alternatives, a shape by its name and an event by its name, joined with ` | `, such as `returns Match | swiped-right`. Commands joined into one box follow Edge Cases. The Mermaid and DOT exports drop notes, as they do today. Other diagrams do not change.
- **FR-008**: The `triggers` and `commands` commands MUST add a last column `returns`, in every format, only when some command in the model states `@returns`. A command row shows its line's response as the board note does without the leading `returns`; a read model row and a row of a command with no response show it blank.
- **FR-009**: A model with no `@returns` MUST produce byte for byte today's output in every command, format and guarantee golden, except the `rules` command output and `docs/RULES.md`, which gain the two new rules. `site/eventline.js` is rebuilt with `node scripts/build-site.js`.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, a "Responses" part under Commands after Append conditions with the dating example, `@returns` in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, a "Response" entry; in `docs/EVENT-MODELING.md`, one line where the write side or DCB is described saying the caller learns the result from the write; in `EVENTLINE-AXI.md`, the `returns` column of `triggers` and `commands`.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `@returns`, if they do not already color every annotation.
- **FR-013**: The library path from `lib/index.js` MUST stay pure, and changed P0 functions MUST stay within the performance budget, measured with `node scripts/bench.js` before and after.

### Key Entities

- **Response**: what a command's caller receives: the first declared alternative the branch that ran recorded, or nothing; a reject code on a refusal; a conflict on a failed write.
- **Alternative**: `{ event }`, the recorded event, or `{ shape, fields, event }`, a named shape built from the listed fields of the recorded event.
- **Command**: today's command gains `returns`, present only when written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The dating decision parses with the response of User Story 1, and validates with only the accepted `guard-outside-append` finding.
- **SC-002**: Each malformed form in FR-002 produces a parse error on the command's line.
- **SC-003**: Each mistake in User Story 3 produces exactly one finding on the command's line.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged except as FR-009 lists; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- The response is what the write side knows at once; it reads no read model, so it never lags.
- Step scenarios (`then [...]`, `then reject CODE`) do not gain a `then returns ...` form in this ticket.
- How a transport encodes the response (status codes, JSON bodies) is not modeled.
- The version is set at merge, and the release note goes in the PR body.
