# Feature Specification: Declare what a command returns to its caller

**Feature Directory**: `specs/021-command-returns`

**Created**: 2026-12-14

**Status**: Implemented

**Input**: User description: "Issue #87 (https://github.com/bytesbybrandon/eventline/issues/87): Declare what a command returns to its caller."
The write side knows its result at once: which branch fired and which events it recorded.
Returning those to the caller is how a swiper sees "It's a match" instantly, without waiting for a read model to catch up.
Today a command cannot say what it returns; only read models have `@query(returns=...)`.
This ticket lets a command declare what its caller receives, as a recorded event or a named shape built from one, and checks that the response is one the command can produce.
Until now `@returns` on a command was an ordinary annotation that nothing read; a model that already writes one may now get a parse error or a finding.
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

**Independent Test**: For each branch of the dating model, call the library function of FR-014, which says what that branch returns, and compare with the scenarios below.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** FR-014 is asked about the match branch, **Then** it answers the alternative `Match`, built from the branch's `pair-matched` recording, because that is the first alternative the branch records.
2. **Given** the dating model, **When** FR-014 is asked about the default branch, **Then** it answers `swiped-right`, because the branch does not record `pair-matched`.
3. **Given** a command with `@returns(pair-matched)` whose default branch records only `swiped-right`, **When** FR-014 is asked about the default branch, **Then** it answers nothing.
4. **Given** the dating model, **When** FR-014 is asked about the `reject DAILY_LIMIT` branch, **Then** it answers the code `DAILY_LIMIT`, without any declaration, and no alternative even when the command has `--[always]-->` events.
5. **Given** any command, **When** its write fails on a conflict, **Then** the docs state that the caller receives the conflict, with `@conflict(fail)`, after an exhausted `@conflict(retry=N)`, and with no `@conflict` written; this outcome is not computed by FR-014, because it belongs to no branch.

---

### User Story 3 - Be told when a response cannot be produced (Priority: P1)

A modeler declares a response the command cannot produce, and `validate` reports it.

**Why this priority**: The issue asks for this check: the returned event is one the command can record, and returned fields are supplied.

**Independent Test**: Validate one model per mistake below and confirm exactly one finding on the command's line.

**Acceptance Scenarios**:

1. **Given** `@returns(match-created)` on a command no branch of which records `match-created`, **When** the model is validated, **Then** one `unknown-return` error on the command's line names `match-created` and the events the command records.
2. **Given** `@returns(Match { matchId } from pair-matched)` where one branch that returns `Match` records `pair-matched` with `matchId` and another records it without, **When** the model is validated, **Then** one `unsourced-return-field` warning on the command's line names `matchId`, `Match`, `pair-matched` and the guard of the branch that lacks it.
3. **Given** `@returns(Match { swiperId } from match-created)` where no branch records `match-created`, **When** the model is validated, **Then** one `unknown-return` error is reported and no `unsourced-return-field` warning for that alternative.
4. **Given** the dating model as written, **When** it is validated, **Then** no `unknown-return` or `unsourced-return-field` finding is reported, and only the accepted `guard-outside-append` finding from #85 is listed.
5. **Given** a response naming an event recorded only by the command's `--[always]-->` edge, and a branch that does not refuse, **When** the model is validated, **Then** no `unknown-return` finding is reported.
6. **Given** a command whose every branch refuses, with an `--[always]-->` edge and `@returns` naming the always event, **When** the model is validated, **Then** one `unknown-return` error is reported for that alternative, because a refusal records nothing.
7. **Given** a command written twice with the same actor and name, where only the second line records `pair-matched` and only the first line states `@returns(pair-matched)`, **When** the model is validated, **Then** one `unknown-return` error is reported on the first line, because each line is checked on its own branches.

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
2. **Given** a response whose alternatives joined with ` | ` are longer than 40 characters, **When** the board is drawn, **Then** the text after `returns ` is clipped to 40 characters, ending with `…`, as the `rejects` note is.
3. **Given** the dating model, **When** `triggers` runs, **Then** each row gains a last column `returns`, which reads `Match | swiped-right` on the `SwipeApi` row and is blank on rows of commands with no response and of read models.
4. **Given** the dating model, **When** `commands` runs, **Then** each row gains a last column `returns`, which reads `Match | swiped-right` for `swipeRight` and is blank for commands with no response.
5. **Given** a model where no command declares `@returns`, **When** any diagram is drawn or `triggers` or `commands` runs, **Then** the output is byte for byte the same as today, with no `returns` column.

---

### User Story 5 - Read about responses in the docs (Priority: P3)

The docs explain how a command declares what it returns, what each outcome returns, and the new checks.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Run the docs examples check and search the docs for the items below.

**Acceptance Scenarios**:

1. **Given** `docs/LANGUAGE.md`, **When** the docs examples check runs, **Then** a "Responses" heading exists under Commands, its `eventline` example parses and validates with no error, and the section names `@returns`, `|`, `from`, `unknown-return` and `unsourced-return-field`.
2. **Given** the docs, **When** they are searched, **Then** each file FR-011 lists contains the item it names.

---

### Edge Cases

- A branch that records none of the alternatives, such as the default branch under `@returns(pair-matched)`: the caller receives nothing; `validate` does not report it.
- A branch that records several alternatives: the caller receives the first in the written order, so the match branch, which records both `swiped-right` and `pair-matched`, returns `Match`.
- An `--[always]-->` event: it is recorded with every branch that does not refuse, so it counts for those branches, for both `unknown-return` and `unsourced-return-field`; a refusing branch records nothing, including the `always` events.
- A command whose every branch refuses: it records nothing, so each alternative gets an `unknown-return` error.
- A command that records the shape's event on several branches with different payloads: `unsourced-return-field` checks each branch that returns that shape, and reports a field when any of them lacks it.
- A branch that records the shape's event twice, or in its own list and in `--[always]-->`: the shape is built from the first recording in the branch's own list, else from the `always` recording; only that recording is checked.
- The same event named twice, such as `@returns(pair-matched | pair-matched)`: allowed; the second alternative is never chosen, and `validate` does not report it.
- An alternative naming an event recorded under a different payload than its declaration: `unsourced-return-field` reads the recording's own fields and does not rely on `event-contract-mismatch`, which is an `eventmodeling` rule and not run under core.
- A command written twice with the same actor and name, which the board joins into one box: each line keeps its own `@returns`, and `unknown-return` and `unsourced-return-field` check each line against its own branches and `always` edge, as the model keeps each line as its own command and the #85 rules check each line; the box shows one `returns` note per line that states one, in source order, with repeats dropped, as #85 does for append notes; `triggers` and `commands` already list each line as its own row.
- A policy rule that calls a command: the policy is the caller; this ticket does not model what a policy does with the response.
- A read model's `@query(returns=one|list|page)` keeps its meaning; `@returns` is valid only on a command, and on a read model, policy or boundary it stays an ordinary annotation, as today.
- A refusal with a payload, such as `reject DAILY_LIMIT { resetsAt }`: out of scope; a refusal returns its code only.
- A refusal or a conflict named in `@returns`, such as `@returns(pair-matched | DAILY_LIMIT)`: `DAILY_LIMIT` is read as an event name, and `unknown-return` reports it, because codes and conflicts are returned without being declared.

## Clarifications

### Session 2026-12-14

- Q: What is the syntax: a command annotation or a per-branch response? → A: A command annotation, named `@returns`, listing ordered alternatives separated by `|`: `@returns(pair-matched | swiped-right)`. The caller receives the first alternative the branch that ran recorded; a branch that recorded none returns nothing. The name `@returns` is kept although `returns` means `one`, `list` or `page` on a read model's `@query`, because a command has no `@query`.
- Q: What may a response name? → A: A recorded event, or a named shape built from a recorded event's fields: `Match { swiperId, targetId } from pair-matched`.
- Q: How does a response relate to reject codes and conflicts? → A: Implicitly: a refusing branch always returns its reject code, and `@conflict(fail)` or an exhausted retry returns the conflict. Neither is declared in `@returns`.
- Q: What does `validate` check? → A: Two core rules: `unknown-return` at error, an alternative whose event no branch of the command records, counting `--[always]-->`; and `unsourced-return-field` at warn, a shape field that no recording of the shape's event on that command carries. The source of a field is the recording's emission payload only.
- Q: How do routes and the board show a response? → A: The board adds a command note `returns ...` after the `rejects` and `append` notes. `triggers` and `commands` gain a `returns` column only when some command in the model declares a response, so outputs of models without one do not change. `parse -f json` carries the response for tools such as SliceRM.
- Q: Spec review: how per-branch is `unsourced-return-field`, and do `always` events count on a refusing branch? → A: It checks each branch that would return the shape and fires when any of them records the event without the field. A refusal records nothing, so `always` events do not count on refusing branches, and a command whose every branch refuses gets `unknown-return` per alternative.
- Q: Spec review fixes → A: `@returns(a, b)`, a keyed `@returns(k=v)`, a quoted name and a repeated shape field are parse errors. The board note is clipped as the `rejects` note is. Both rules are checked per command line. A shape is built from the branch's first own recording of the event, else its `always` recording. Reject payloads are out of scope. `@returns` on a command was an ignored free annotation before, so the release note says it may now produce errors.
- Q: Smaller calls made in drafting, confirmed in spec review → A: A shape field is a plain name, not a computed `name: expression`. The board and the columns show a shape by its name and an event by its name, joined with ` | `. A recording with no field list, such as `[pair-matched]`, carries the fields of the event's declaration when it has one, else no fields. A repeated alternative is allowed and not reported. A step scenario gains no `then returns ...` form.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept a response on a command as the annotation `@returns(alternative | alternative ...)`, one or more alternatives separated by `|`. An alternative is an event name, such as `pair-matched`, or a named shape `Name { field, ... } from event`, such as `Match { swiperId, targetId } from pair-matched`, whose fields are plain names separated by `,`.
- **FR-002**: `@returns` with no alternative, an empty alternative such as `@returns(a | )`, alternatives separated by `,` such as `@returns(a, b)`, a keyed value such as `@returns(k=v)`, a quoted name such as `@returns("a-b")`, a shape with no `from event`, a shape with no fields, a field that is not a plain name, a field repeated in one shape such as `Match { a, a }`, an alternative that is not a name or a shape, and more than one `@returns` on one command line MUST be parse errors on the command's line, naming the allowed forms. The check reads the annotation's text as written, so the general annotation parser's splitting on `,`, keying on `=` and unquoting cannot hide a mistake.
- **FR-003**: The response's meaning MUST be: when a branch records events, the caller receives the first alternative, in written order, whose event that branch records, counting the command's `--[always]-->` events; a shape is built from the fields of that branch's first recording of the event in its own list, else of its `always` recording, and a field that recording lacks is missing from the response and reported by FR-006; when the branch records none of them, the caller receives nothing. A branch that refuses with `reject CODE` records nothing, including `always` events, and returns `CODE`. A write that fails on a conflict returns the conflict: with `@conflict(fail)`, after an exhausted `@conflict(retry=N)`, and with no `@conflict` written, where the model does not state whether the store retries. Neither a code nor a conflict is declared in `@returns`.
- **FR-004**: The parser MUST take `returns` out of a command's `annotations`, as #85 takes `append` and `conflict`, and store it as `returns`, a list in written order of `{ event }` for an event and `{ shape, fields, event }` for a shape, with `fields` a list of names. `parse -f json` MUST carry it at `commands[].returns`. A command without `@returns` MUST have no `returns` key, so `parse` output is unchanged. `@returns` on a read model, policy or boundary is not parsed by this ticket and stays in its `annotations`.
- **FR-005**: `validate` MUST report, with a new core rule `unknown-return` at error, on the command's line, once per alternative whose event no branch of that command line records, counting its `--[always]-->` events only when some branch of that line does not refuse, naming the event and listing the events the line records.
- **FR-006**: `validate` MUST report, with a new core rule `unsourced-return-field` at warn, on the command's line, once per shape and field, a field missing from the recording that builds the shape (FR-003) on any branch of that command line that returns the shape, naming the field, the shape, the event and the guard of the first such branch (`default` or `always` as written). A recording carries its plain and computed field names; a recording with no field list carries its event declaration's fields, or none when the event is not declared with fields. An alternative already reported by `unknown-return` is not checked.
- **FR-007**: The board MUST give a command that states `@returns` a note after today's `translates`, `checks`, `rejects` and `append` notes: `returns` followed by its alternatives, a shape by its name and an event by its name, joined with ` | `, such as `returns Match | swiped-right`, with the text after `returns ` clipped to 40 characters as the `rejects` note is. Commands joined into one box follow Edge Cases. The Mermaid and DOT exports drop notes, as they do today. Other diagrams do not change.
- **FR-008**: The `triggers` and `commands` commands MUST add a last column `returns`, in every format, only when some command in the model states `@returns`. A command row shows its line's response as the board note does, without the leading `returns` and without clipping; a read model row and a row of a command with no response show it blank.
- **FR-009**: A model with no `@returns` MUST produce byte for byte today's output in every command, format and guarantee golden, except the `rules` command output and `docs/RULES.md`, which gain the two new rules. `site/eventline.js` is rebuilt with `node scripts/build-site.js`.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, `unknown-return` in the `references` category and `unsourced-return-field` in `fields`, and `docs/RULES.md` MUST be regenerated.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, a "Responses" part under Commands after Append conditions with the dating example, `@returns` in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, a "Response" entry; in `docs/EVENT-MODELING.md`, one line where the write side or DCB is described saying the caller learns the result from the write; in `EVENTLINE-AXI.md`, the `returns` column of `triggers` and `commands`.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `@returns`, if they do not already color every annotation.
- **FR-013**: The library path from `lib/index.js` MUST stay pure, and changed P0 functions MUST stay within the performance budget, measured with `node scripts/bench.js` before and after.
- **FR-014**: The library MUST expose, from the pure path of `lib/index.js`, a function that takes a parsed command and one of its branches and answers what that branch returns: the reject code for a refusing branch, else the alternative FR-003 chooses and the recording that builds it, else nothing. Both rules use it.
- **FR-015**: The release note in the PR body MUST say that `@returns` on a command was an ignored free annotation before, and may now produce a parse error or a finding.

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
- A refusal carries no payload; `reject CODE { ... }` is out of scope.
- Step scenarios (`then [...]`, `then reject CODE`) do not gain a `then returns ...` form in this ticket.
- How a transport encodes the response (status codes, JSON bodies) is not modeled.
- The version is set at merge, and the release note goes in the PR body.
