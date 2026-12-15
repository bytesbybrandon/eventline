# Feature Specification: Describe read-your-own-writes with positions

**Feature Directory**: `specs/023-read-your-writes`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #88 (https://github.com/bytesbybrandon/eventline/issues/88): Describe read-your-own-writes with positions."
When a read model is updated after the write, by a projector, a caller that writes and then reads can see data from before its own write.
Read-your-own-writes closes that gap: the append returns its position in the store, the caller passes that position to its next query, and the query waits until the projection has reached it.
Today `@strong` is the only way to ask for fresh data, it is written only on a `from [...]` read inside a command or policy, and it does not say how freshness is achieved.
This ticket lets a command state that it returns its position, and lets the read side state that it waits for a position, and checks that the two meet.
It depends on #87 ([specs/021-command-returns](../021-command-returns/spec.md)), which lets a command declare what its caller receives, and it must fit #86, specified in parallel, which lets a read model declare that it is updated inline, in the write's transaction, or async, by a projector.
The running example is the dating model of #85 and #87, with a read model of each swiper's matches that a screen reads through a route.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - State that a command returns its position (Priority: P1)

A modeler says the swipe command returns the position of its write, so the app can hand it to the next query.
The parsed command holds that it returns a position.

**Why this priority**: Without it nothing in the model says where a position comes from.

**Independent Test**: Parse the dating model below and confirm the command's position flag; confirm it through the board, `commands` and `parse -f json`.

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

The syntax above (`@position`, `@awaits(swipeRight)`) is a placeholder for the drafted questions; see Q1 to Q3.

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the command holds `position: true`, and `annotations` holds no `position` entry. [NEEDS CLARIFICATION: Q1 and Q3, the syntax for returning a position and whether it is part of `@returns`.]
2. **Given** a command with no position stated, **When** it is parsed, validated and drawn, and `triggers` and `commands` run, **Then** every output is byte for byte the same as today.
3. **Given** a malformed position annotation, such as one with arguments or written twice, **When** the model is parsed, **Then** parsing fails on the command's line, naming the allowed form.
4. **Given** the model above, **When** `parse -f json` runs, **Then** the command carries `position: true`.

---

### User Story 2 - State that a read waits for a position (Priority: P1)

A modeler says that a query of the `Matches` read model may carry a position from `swipeRight` and waits until the projection reaches it, so the swiper sees the match they just made.

**Why this priority**: This is the other half of read-your-own-writes, and the issue asks where it is stated.

**Independent Test**: Parse the model above and confirm the read side's wait; confirm it through the board, `triggers` and `parse -f json`.

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the read side holds the commands whose positions it waits for, `['swipeRight']`. [NEEDS CLARIFICATION: Q2, whether the wait belongs to a `from [...]` read, the read model, or the route.]
2. **Given** a read model with no wait stated, **When** it is parsed, **Then** its output is the same as today.
3. **Given** a malformed wait, such as an empty list or a quoted name, **When** the model is parsed, **Then** parsing fails on the line, naming the allowed form.

---

### User Story 3 - Be told when a wait cannot work (Priority: P1)

A modeler states a wait that no write can satisfy, or one that has no effect, and `validate` reports it.

**Why this priority**: A wait that names the wrong command makes the app pass a position the read cannot use.

**Independent Test**: Validate one model per mistake below and confirm exactly one finding on the line of the wait.

**Acceptance Scenarios** (rule names and levels are drafts; see Q4):

1. **Given** a wait naming a command that does not exist, or one that does not return a position, **When** the model is validated, **Then** one `unknown-await` error names the command and says why.
2. **Given** a wait naming a command none of whose recorded events the read model folds, **When** the model is validated, **Then** one `unrelated-await` warning names the command and the read model, because the projection never moves for that write.
3. **Given** a wait on a read model that #86 marks inline, **When** the model is validated, **Then** one `inline-await` info says the wait is not needed, because an inline read model is current when the write commits. [NEEDS CLARIFICATION: Q4, whether this check is in this ticket, given #86 is not merged.]
4. **Given** the model above, **When** it is validated, **Then** no new finding is reported.

---

### User Story 4 - See positions and waits on the board and in listings (Priority: P2)

A reader opens the board and sees which command returns a position and which read waits for it.

**Why this priority**: The issue asks how the board and docs show it.

**Independent Test**: Draw the board for the model above; run `triggers` and `commands` on it.

**Acceptance Scenarios** (drafts; see Q5):

1. **Given** the model above, **When** the board is drawn, **Then** the swipe command's `returns` note ends with `+ position`, as `returns Match | swiped-right + position`, and a command with `@position` and no `@returns` has the note `returns position`.
2. **Given** the model above, **When** the board is drawn, **Then** the `Matches` read model has the note `awaits swipeRight`.
3. **Given** the model above, **When** `commands` runs, **Then** the `returns` column of #87 reads `Match | swiped-right + position`; **When** `triggers` runs, **Then** each row gains a last column `awaits`, only when some read model in the model states a wait.
4. **Given** a model with no position and no wait, **When** any diagram is drawn or any listing runs, **Then** the output is byte for byte the same as today.

---

### User Story 5 - Read how freshness is achieved (Priority: P2)

The docs explain read-your-own-writes, and how `@strong`, inline read models and position waits relate.

**Why this priority**: The issue asks to document that `@strong` keeps meaning "must be current" and how it relates to the two ways of achieving it.

**Independent Test**: Run the docs examples check and search the docs for the items FR-011 lists.

**Acceptance Scenarios**:

1. **Given** `docs/LANGUAGE.md`, **When** the docs examples check runs, **Then** a "Read your own writes" part exists, its `eventline` example parses and validates with no error, and it names the position and wait syntax and each new rule.
2. **Given** the docs, **When** they are searched, **Then** each file FR-011 lists contains the item it names.

---

### Edge Cases

- A refusing branch records nothing, so it has no position; the caller receives the reject code only, as #87 says.
- A write that fails on a conflict has no position; the caller receives the conflict.
- A branch that records no event, if a command can have one, has no position.
- A command with `@position` and no `@returns`: the caller receives the position alone on every branch that records events.
- A read waiting for several commands' positions: the caller passes the one it holds; the wait is the same.
- A read model folded from events of several commands, only some of which return a position: only those can be waited for; the others are not reported.
- A position from one store and a read model fed from another: out of scope; the model has one store.
- A `from [...]` read inside a command or policy that waits for a position: depends on Q2.
- A read marked `@strong` from an async read model: #86 reports it; a position wait does not make it current, it only makes it current up to the caller's own write.
- A timeout on the wait, and what the caller receives when the projection does not reach the position in time: out of scope; transports and timeouts are not modeled.
- A command written twice with the same actor and name: each line keeps its own position flag, as #87 does for `@returns`, and a wait naming the command is satisfied when any of its lines returns a position. [NEEDS CLARIFICATION: confirm with Q4.]

## Clarifications

Questions for the owner, drafted 2026-12-14. Each lists options with an example; the recommendation is first.

- Q1 [NEEDS CLARIFICATION]: The syntax for returning a position.
  A (recommended): a bare command annotation `@position`, as in `swipeRight(...) @returns(Match ... | swiped-right) @position`; it holds on every branch that records events.
  B: a reserved alternative inside `@returns`, as in `@returns(Match ... | swiped-right + position)`.
  C: a reserved field of a shape, as in `@returns(Match { swiperId, targetId, position } from pair-matched)`; only branches returning that shape carry it.
  D: no syntax; every command that records events returns a position, and only the read side states a wait.
- Q2 [NEEDS CLARIFICATION]: Whether the wait is a property of the read, the read model, or the route.
  A (recommended): the read model, as `@awaits(swipeRight)` on the read model, meaning every query of it may carry a position from `swipeRight`; the projection's progress is what the wait reads, and it belongs to the read model.
  B: the route, as `@trigger(type=endpoint, name="MatchesApi", route="GET /matches", awaits=swipeRight)`; two routes to the same read model may differ.
  C: the read, as a fourth freshness value on a `from [...]` fact, `from [Matches(swiperId) @after(swipeRight)]`; this reaches reads inside commands and policies, but not a screen's or API's query, which has no `from [...]` today.
  D: a key of `@query`, as `@query(returns=list, awaits=swipeRight)`; same meaning as A, inside the annotation that already says how a read model is read.
- Q3 [NEEDS CLARIFICATION]: How the position relates to `@returns`.
  A (recommended): separate; the position travels with the response of every branch that records events, whatever alternative it returns, and a command may state a position without `@returns`.
  B: part of the response; the position is written in `@returns` (Q1 B or C) and appears only where the response says so.
  C: implied by `@returns`; every command with `@returns` returns its position, with no extra syntax.
- Q4 [NEEDS CLARIFICATION]: What `validate` checks.
  A (recommended): `unknown-await` at error for a wait naming a command that does not exist or does not return a position; `unrelated-await` at warn for a wait naming a command none of whose recorded events the read model folds; no inline check in this ticket, and #86 or a follow-up adds `inline-await` at info once inline read models exist.
  B: as A, plus `inline-await` at info in this ticket, written against #86's annotation, so this ticket merges after #86.
  C: as A, plus `unawaited-position` at info for a command that returns a position no read waits for.
  D: only `unknown-await`.
- Q5 [NEEDS CLARIFICATION]: How the board and listings show it.
  A (recommended): notes only; the command's `returns` note gains `+ position` (or reads `returns position` alone), the read model gains the note `awaits swipeRight`, `commands` shows the position in its `returns` column, and `triggers` gains an `awaits` column only when some read model states a wait.
  B: as A, plus a dashed arrow from the command to the read model labeled `awaits`; this draws a link the model states, but adds a new kind of arrow to the board.
  C: the board only; no listing changes.
- Q6 [NEEDS CLARIFICATION]: How the docs describe `@strong`.
  A (recommended): `@strong` keeps meaning "must be current, up to every write committed before the read"; the docs say an inline read model (#86) provides it, and a position wait does not, because it is current only up to the caller's own write; a position wait is how a caller gets its own write from an async read model.
  B: as A, and `@strong` on a read of an async read model whose wait names the reading command is accepted, not reported by #86.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST let a command state that it returns its position. [NEEDS CLARIFICATION: syntax, Q1 and Q3.]
- **FR-002**: Malformed position syntax MUST be a parse error on the command's line, naming the allowed form.
- **FR-003**: The position's meaning MUST be: the store's position after the write of the branch that ran; a refusing branch and a failed write return no position.
- **FR-004**: The parser MUST store the position on the command as `position: true`, take it out of `annotations`, and carry it in `parse -f json`; a command without it has no `position` key.
- **FR-005**: The notation MUST let the read side state that it waits for a position from named commands. [NEEDS CLARIFICATION: where, Q2.]
- **FR-006**: Malformed wait syntax MUST be a parse error on its line, naming the allowed form.
- **FR-007**: The parser MUST store the wait as `awaits`, a list of command names in written order, take it out of `annotations`, and carry it in `parse -f json`; without it there is no `awaits` key.
- **FR-008**: `validate` MUST report the checks Q4 settles, each in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-009**: The board and listings MUST show positions and waits as Q5 settles; a model with neither MUST produce byte for byte today's output in every command, format and guarantee golden, except the `rules` command output and `docs/RULES.md`.
- **FR-010**: `site/eventline.js` MUST be rebuilt with `node scripts/build-site.js`.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, a "Read your own writes" part, the new syntax in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, a "Position" entry and a `@strong` line in Freshness Policy as Q6 settles; in `docs/EVENT-MODELING.md`, one line on read-your-own-writes; in `EVENTLINE-AXI.md`, any new listing column.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color the new annotations, if they do not already color every annotation.
- **FR-013**: The library path from `lib/index.js` MUST stay pure, and changed P0 functions MUST stay within the performance budget, measured with `node scripts/bench.js` before and after.
- **FR-014**: `responseOf(cmd, branch)` of #87 MUST say whether the branch returns a position, so both the rules and tools read one answer. [NEEDS CLARIFICATION: confirm with Q3.]
- **FR-015**: The release note in the PR body MUST say that the new annotation names were free annotations before and may now produce a parse error or a finding.

### Key Entities

- **Position**: where the store stands after a write; returned to the caller of a command that states it, on every branch that records events.
- **Wait**: a statement on the read side that a query may carry a position from named commands and waits until the projection reaches it.
- **Command**: gains `position`, present only when written.
- **Read model** (or route or read, per Q2): gains `awaits`, present only when written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The dating model with `Matches` parses with the position and wait of User Stories 1 and 2, and validates with only the accepted `guard-outside-append` finding.
- **SC-002**: Each malformed form produces a parse error on its line.
- **SC-003**: Each mistake in User Story 3 produces exactly one finding.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged except as FR-009 lists; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- A model has one event store, so a position is comparable across every read model.
- The position's encoding, how the caller passes it (header, query parameter) and how long a query waits are not modeled.
- A position wait gives read-your-own-writes, not "current": it says nothing about other callers' writes.
- `@strong`, `@eventual` and `@fresh<...>` keep their meaning and syntax.
- #86 decides the inline or async annotation; this ticket does not define it.
- The version is set at merge, and the release note goes in the PR body.
