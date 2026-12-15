# Feature Specification: Describe read-your-own-writes with positions

**Feature Directory**: `specs/023-read-your-writes`

**Created**: 2026-12-14

**Status**: Implemented

**Input**: User description: "Issue #88 (https://github.com/bytesbybrandon/eventline/issues/88): Describe read-your-own-writes with positions."
When a read model is updated after the write, by a projector, a caller that writes and then reads can see data from before its own write.
Read-your-own-writes closes that gap: the append returns its position in the store, the caller passes that position to its next query, and the query waits until the projection has reached it.
Today `@strong` is the only way to ask for fresh data, it is written only on a `from [...]` read inside a command or policy, and it does not say how freshness is achieved.
This ticket lets a command state that it returns its position, lets a read model state that its queries wait for positions from named commands, and checks that the two meet.
It depends on #87 ([specs/021-command-returns](../021-command-returns/spec.md)), which lets a command declare what its caller receives, and it fits #86, specified in parallel, which lets a read model declare `@update(inline)` or `@update(async)`.
Until now `@position` and `@awaits` were ordinary annotations that nothing read; a model that already writes one may now get a parse error or a finding.
The running example is the dating model of #85 and #87, with a read model of each swiper's matches that an API reads.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - State that a command returns its position (Priority: P1)

A modeler says the swipe command returns the position of its write, so the app can hand it to the next query.
The parsed command holds that it returns a position.

**Why this priority**: Without it nothing in the model says where a position comes from.

**Independent Test**: Parse the dating model below and confirm the command's position; confirm it through the board, `commands`, `triggers` and `parse -f json`.

```text
// fragment: dating swipe with read-your-own-writes
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right) @position
  @trigger(type=endpoint, name="SwipeApi", route="POST /swipes")
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]

readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @query(returns=list)
  @awaits(swipeRight)
  @trigger(type=endpoint, name="MatchesApi", route="GET /matches")
```

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the command holds `position: true`, and `annotations` holds no `position` entry.
2. **Given** a command with no `@position`, **When** it is parsed, validated and drawn, and every listing runs, **Then** every output is byte for byte the same as today, except the `rules` listing and `docs/RULES.md`, which gain the two new rules.
3. **Given** a malformed `@position`, as FR-002 lists, **When** the model is parsed, **Then** parsing fails on the command's line, naming the allowed form.
4. **Given** the model above, **When** `parse -f json` runs, **Then** the command carries `position: true` at `commands[].position`.
5. **Given** a command with `@position` and no `@returns`, **When** it is parsed, **Then** it holds `position: true` and no `returns` key.

---

### User Story 2 - State that a read model's queries wait for a position (Priority: P1)

A modeler says that a query of the `Matches` read model may carry a position from `swipeRight`, and waits until the projection reaches it, so the swiper sees the match they just made.

**Why this priority**: This is the other half of read-your-own-writes, and the issue asks where it is stated.

**Independent Test**: Parse the model above and confirm the read model's wait; confirm it through the board, `triggers` and `parse -f json`.

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the read model holds `awaits: ['swipeRight']`, and `annotations` holds no `awaits` entry.
2. **Given** `@awaits(swipeRight, likeProfile)`, **When** it is parsed, **Then** the read model holds `awaits: ['swipeRight', 'likeProfile']` in written order.
3. **Given** a read model with no `@awaits`, **When** it is parsed, **Then** it has no `awaits` key and every output is byte for byte the same as today, except the `rules` listing and `docs/RULES.md`.
4. **Given** a malformed `@awaits`, as FR-006 lists, **When** the model is parsed, **Then** parsing fails on the read model's line, naming the allowed form.
5. **Given** the model above, **When** `parse -f json` runs, **Then** the read model carries `awaits` at `views[].awaits`.

---

### User Story 3 - Be told when a wait cannot work (Priority: P1)

A modeler states a wait that no write can satisfy, or one that never moves, and `validate` reports it.

**Why this priority**: A wait that names the wrong command makes the app pass a position the read cannot use.

**Independent Test**: Validate one model per mistake below and confirm exactly one finding on the read model's line.

**Acceptance Scenarios**:

1. **Given** `@awaits(likeProfile)` where no command is named `likeProfile`, **When** the model is validated, **Then** one `unknown-await` error names `likeProfile` and says no command has that name.
2. **Given** `@awaits(swipeRight)` where no line of `swipeRight` states `@position`, **When** the model is validated, **Then** one `unknown-await` error names `swipeRight` and says it returns no position.
3. **Given** `@awaits(swipeRight)` on a read model folded only from `profile-viewed`, which `swipeRight` never records, **When** the model is validated, **Then** one `unrelated-await` warning names `swipeRight`, the read model and the events it folds, because the projection never moves for that write.
4. **Given** `@awaits(swipeRight)` where `swipeRight` states `@position` and every branch refuses, **When** the model is validated, **Then** one `unknown-await` error names `swipeRight` and says it returns no position, because it never records.
5. **Given** a wait already reported by `unknown-await`, **When** the model is validated, **Then** no `unrelated-await` is reported for it.
6. **Given** the model above, **When** it is validated, **Then** no `unknown-await` or `unrelated-await` finding is reported, and only the accepted `guard-outside-append` finding is listed.

---

### User Story 4 - See positions and waits on the board and in listings (Priority: P2)

A reader opens the board and sees which command returns a position and which read model waits for it; a tool listing routes sees the same.

**Why this priority**: The issue asks how the board and docs show it.

**Independent Test**: Draw the board for the model above; run `triggers` and `commands` on it, in TOON, text and JSON.

**Acceptance Scenarios**:

1. **Given** the model above, **When** the board is drawn, **Then** the swipe command's note reads `returns Match | swiped-right + position`.
2. **Given** a command with `@position` and no `@returns`, **When** the board is drawn, **Then** the command has the note `returns position`.
3. **Given** the model above, **When** the board is drawn, **Then** the `Matches` read model has the note `awaits swipeRight`.
4. **Given** the model above, **When** `commands` runs, **Then** the `returns` column reads `Match | swiped-right + position` for `swipeRight`; **When** `triggers` runs, **Then** the `SwipeApi` row's `returns` reads the same.
5. **Given** the model above, **When** `triggers` runs, **Then** each row gains a last column `awaits`, which reads `swipeRight` on the `MatchesApi` row and is blank on command rows and on rows of read models with no wait.
6. **Given** a model with no `@position` and no `@awaits`, **When** any diagram is drawn or any listing runs, **Then** the output is byte for byte the same as today, except the `rules` listing and `docs/RULES.md`.

---

### User Story 5 - Read how freshness is achieved (Priority: P2)

The docs explain read-your-own-writes, and how `@strong`, inline read models and position waits relate.

**Why this priority**: The issue asks to document that `@strong` keeps meaning "must be current" and how it relates to inline projections and to position waits.

**Independent Test**: Run the docs examples check and search the docs for the items FR-011 lists.

**Acceptance Scenarios**:

1. **Given** `docs/LANGUAGE.md`, **When** the docs examples check runs, **Then** a "Read your own writes" part exists, its `eventline` example parses and validates with no error, and it names `@position`, `@awaits`, `@strong`, `unknown-await` and `unrelated-await`.
2. **Given** the docs, **When** they are searched, **Then** each file FR-011 lists contains the item it names.

---

### Edge Cases

- A refusing branch records nothing, so it has no position; the caller receives the reject code only, as #87 says.
- A write that fails on a conflict has no position; the caller receives the conflict.
- A branch that records events returns the position whether or not it returns a `@returns` alternative.
- A branch that does not refuse and records nothing, such as `--[x]--> []` with no `--[always]-->` edge, returns no position, and `responseOf` answers `null` for it, as today.
- A command with `@position` whose every branch refuses never records, so it returns no position, and a wait naming it gets `unknown-await`.
- A command with `@position` and no `@returns`: the caller receives the position alone on every branch that records events.
- A read model waiting for several commands: the caller passes the position it holds; the wait is the same.
- A read model folded from events of several commands, only some of which return a position: only those may be named; the others are not reported.
- A command written twice with the same actor and name: each line keeps its own `@position`, as #87 does for `@returns`; a wait naming the command passes `unknown-await` when any line of that name states `@position`, and passes `unrelated-await` when the read model folds an event any line of that name records, counting `--[always]-->` events.
- Two commands with the same name and different actors: `@awaits` names a command by name only, so both count.
- `@awaits` on a command, policy or boundary, and `@position` on a read model, policy or boundary: not parsed by this ticket; they stay ordinary annotations.
- A read model with `@awaits` and `@update(inline)` from #86: not reported by this ticket; an `inline-await` check is a follow-up after #86 lands.
- A command with `@position` that no read model waits for: not reported.
- A read marked `@strong` from a read model with `@awaits`: `@awaits` does not make it current; #86's `strong-async-read` applies as it does without a wait.
- One event store per model: a position is comparable across every read model; several stores are out of scope.
- The position's encoding, how the caller passes it (header, query parameter), how long a query waits and what it returns on a timeout: out of scope.
- A `from [...]` read inside a command or policy that waits for a position: out of scope; a wait belongs to the read model's queries.

## Clarifications

### Session 2026-12-14

- Q: What is the syntax for returning a position? → A: A bare command annotation `@position`, which holds on every branch that records events.
- Q: Is the wait a property of the read, the read model or the route? → A: The read model, as `@awaits(command, ...)`: every query of it may carry a position from a named command, because the wait reads the projection's progress, which belongs to the read model.
- Q: How does the position relate to `@returns`? → A: Separate. Every branch that records events carries the position, whatever alternative it returns, and a command may state `@position` without `@returns`. `responseOf(cmd, branch)` says whether a branch returns a position.
- Q: What does `validate` check? → A: `unknown-await` at error for a wait naming a command that does not exist or does not return a position, and `unrelated-await` at warn for a wait naming a command none of whose recorded events the read model folds. A check for a wait on an inline read model is a follow-up after #86 lands.
- Q: How do the board and listings show it? → A: Notes only. The command's `returns` note ends with `+ position`, or reads `returns position` alone; the read model gets the note `awaits swipeRight`; `commands` and `triggers` show the position in the `returns` column; `triggers` gains an `awaits` column only when some read model states a wait.
- Q: How do the docs describe `@strong`? → A: `@strong` means current up to every write committed before the read; only an inline read model provides it. A position wait does not, because it is current only up to the caller's own write; it is how a caller reads its own write from an async read model.
- Q: Spec review: does a branch that records nothing return a position? → A: No. A non-refusing branch that records nothing, such as `--[x]--> []` with no `always` edge, returns no position, and `responseOf` answers `null` for it, as today.
- Q: Spec review: does a `@position` command whose every branch refuses return a position? → A: No. A wait naming it gets `unknown-await`, and `unrelated-await` counts only events of branches that can record, with `--[always]-->` events only when some branch does not refuse, as #87's `unsourced-return-field` does.
- Q: Spec review fixes → A: The `awaits` note is the read model's last note, after `from` and `read in`. A new `Model.responseText` builds the `+ position` text for the board and both listings, and one shared test decides when the `returns` column appears. A plain name is the pattern `@returns` uses. The `triggers` listing's `rows()` is split to meet its complexity target. Byte for byte promises except the `rules` listing and `docs/RULES.md`.
- Q: Spec approval: does a `@position` command whose every branch refuses still show its position on the board and listings? → A: Yes. The board draws what the model states, so its note still reads `returns ... + position` or `returns position`, and the `returns` column shows the same; `unknown-await` is how `validate` reports that it never returns one.
- Q: Smaller calls made in drafting, confirmed in spec review → A: `@position` takes no arguments; `@awaits` lists plain command names separated by `,`; malformed forms are parse errors; the `returns` column appears when some command states `@returns` or `@position`; a command name in `@awaits` covers every line and actor of that name; the `awaits` note and column list names joined with `, `.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept `@position`, with no arguments, on a command, meaning the command returns the store's position after its write.
- **FR-002**: `@position(...)` with any argument, including empty parentheses, and more than one `@position` on one command line MUST be parse errors on the command's line, naming the allowed form.
- **FR-003**: The position's meaning MUST be: a branch that records at least one event, in its own list or by the command's `--[always]-->` edge, returns the position of that write together with the response #87 defines; a refusing branch records nothing and returns no position; a branch that does not refuse and records nothing returns no position; a write that fails on a conflict returns no position. A command line "returns a position" when it states `@position` and some branch of it records at least one event.
- **FR-004**: The parser MUST take `position` out of a command's `annotations`, as #87 takes `returns`, and store `position: true`. `parse -f json` MUST carry it at `commands[].position`. A command without `@position` MUST have no `position` key.
- **FR-005**: The notation MUST accept `@awaits(command, ...)` on a read model, one or more plain command names separated by `,`, a plain name matching `^[A-Za-z_][\w-]*$`, the pattern `@returns` uses (`RETURN_NAME` in `lib/parser.js`), meaning a query of the read model may carry a position returned by one of those commands and waits until the projection has reached it.
- **FR-006**: `@awaits` with no name, an empty name such as `@awaits(a, )`, a quoted name, a keyed value such as `@awaits(k=v)`, a name that is not a plain name, a name repeated in one list, and more than one `@awaits` on one read model MUST be parse errors on the read model's line, naming the allowed form. The check reads the annotation's raw text as written, as #87's `returnsFrom` does, so the general annotation parser's splitting on `,`, keying on `=` and unquoting cannot hide a mistake.
- **FR-007**: The parser MUST take `awaits` out of a read model's `annotations` and store it as `awaits`, a list of names in written order. `parse -f json` MUST carry it at `views[].awaits`. A read model without `@awaits` MUST have no `awaits` key.
- **FR-008**: `validate` MUST report, on the read model's line, once per named command: a new core rule `unknown-await` at error, in the `references` category, when no command has that name or no line of that name returns a position (FR-003), saying which; and a new core rule `unrelated-await` at warn, in the `references` category, when the read model's sources fold none of the events any line of that name can record, counting the events of branches that do not refuse, and its `--[always]-->` events only when some branch of that line does not refuse, naming the command, the read model and the events it folds. A name reported by `unknown-await` is not checked by `unrelated-await`. Each rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-009**: The board MUST show a command line with `@position` by ending its `returns` note with ` + position`, or, with no `@returns`, by the note `returns position`; the clipping of #87 applies to the alternatives only, so ` + position` is never clipped. A read model with `@awaits` MUST get the note `awaits` followed by its names joined with `, `, clipped to 40 characters as the `rejects` note is, as its last note, after the `from` and `read in` notes of `viewNotes` in `lib/diagram/board.js`. The Mermaid and DOT exports drop notes, as they do today. Other diagrams do not change.
- **FR-010**: The `returns` column of `commands` and `triggers` MUST appear when some command states `@returns` or `@position`, decided by one shared test in `lib/model.js` that both the `run()` column list and the `rows()` of each listing use, and a command row MUST show the board note's text without the leading `returns` and without clipping. `triggers` MUST add a last column `awaits`, in every format, only when some read model states `@awaits`, showing a read model row's names joined with `, ` and blank on other rows. A model with neither annotation MUST produce byte for byte today's output in every command, format and guarantee golden, except the `rules` command output and `docs/RULES.md`, which gain the two new rules. `site/eventline.js` is rebuilt with `node scripts/build-site.js`.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, a "Read your own writes" part after Responses with the example above, saying how `@strong`, inline read models and position waits relate as the Clarifications state, `@position` and `@awaits` in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, a "Position" entry and a sentence in Freshness Policy saying what `@strong` means and that a position wait does not provide it; in `docs/EVENT-MODELING.md`, one line on read-your-own-writes; in `EVENTLINE-AXI.md`, the `awaits` column of `triggers` and the position in the `returns` column.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `@position` and `@awaits`, if they do not already color every annotation.
- **FR-013**: The library path from `lib/index.js` MUST stay pure, and changed P0 functions MUST stay within the performance budget, measured with `node scripts/bench.js` before and after.
- **FR-014**: `responseOf(cmd, branch)` from #87 MUST, for a command with `@position`, add `position: true` to the answer of a branch that records at least one event, and answer `{ position: true }` for such a branch that returns no alternative; a branch that does not refuse and records nothing answers `null`, refusing branches answer `{ reject }`, and commands without `@position` keep today's answers.
- **FR-015**: The release note in the PR body MUST say that `@position` on a command and `@awaits` on a read model were ignored free annotations before, and may now produce a parse error or a finding.
- **FR-016**: A new pure helper `Model.responseText(cmd, alternatives)` in `lib/model.js` MUST build the response text: `alternatives` (by default `Model.returnsText(cmd)`, unclipped) followed by ` + position` when the line states `@position`, or `position` alone when it has no `@returns`, or `''` with neither. The board passes the alternatives clipped to 40 characters and prefixes `returns `; `commands` and `triggers` use it unclipped. `returnsText` keeps its meaning.
- **FR-017**: The `rows()` function of `lib/commands/triggers.js`, at cyclomatic complexity 15 against a target of 12, MUST be split so each part meets its target after the `awaits` column is added, and its budget comment MUST be updated with the measured values.

### Key Entities

- **Position**: where the store stands after a write; returned to the caller of a command with `@position`, on every branch that records events.
- **Wait**: `@awaits` on a read model: its queries may carry a position from the named commands and wait until the projection reaches it.
- **Command**: gains `position`, present only when written.
- **Read model**: gains `awaits`, present only when written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The dating model with `Matches` parses with the position and wait of User Stories 1 and 2, and validates with only the accepted `guard-outside-append` finding.
- **SC-002**: Each malformed form in FR-002 and FR-006 produces a parse error on its line.
- **SC-003**: Each mistake in User Story 3 produces exactly one finding on the read model's line.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged except as FR-010 lists; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- A model has one event store, so a position is comparable across every read model.
- A position wait gives read-your-own-writes, not "current": it says nothing about other callers' writes.
- `@strong`, `@eventual` and `@fresh<...>` keep their syntax and meaning.
- #86 defines `@update(inline|async)` and `strong-async-read`; this ticket defines neither.
- The version is set at merge, and the release note goes in the PR body.
- #86 also edits `docs/GLOSSARY.md` Freshness Policy, so a merge conflict there is expected and resolved by hand.
- The `docs-steward` refresh of `.documentation/project.json` is deferred to #97.
