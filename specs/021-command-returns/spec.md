# Feature Specification: Declare what a command returns to its caller

**Feature Directory**: `specs/021-command-returns`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #87 (https://github.com/bytesbybrandon/eventline/issues/87): Declare what a command returns to its caller."
The write side knows its result at once: which branch fired and which events it recorded.
Returning those to the caller is how a swiper sees "It's a match" instantly, without waiting for a read model to catch up.
Today a command cannot say what it returns; only read models have `@query(returns=...)`.
This ticket lets a command declare what its caller receives, such as a recorded event or a named shape built from it, and checks that the response is one the command can produce.
The ticket's example event `match-created` is the `pair-matched` event of the dating model in [specs/016-append-condition](../016-append-condition/spec.md); this spec reuses that model.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Declare what a command returns (Priority: P1)

A modeler of a dating app says the swipe command returns the match to the swiper when the swipe makes one, so the app can show "It's a match" from the write's own result.
The parsed command holds its declared response.

**Why this priority**: This is the feature; without it a model cannot state what a caller receives from a write.

**Independent Test**: Parse the dating model below and confirm the command's declared response for each of its outcomes; confirm through `validate`, the board and `parse -f json`.

```text
// fragment: dating swipe, syntax pending CLARIFY Q1
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3) @returns(pair-matched)
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]
```

The swipe has four outcomes a caller can see: the match branch, the default branch (records only `swiped-right`), `reject DAILY_LIMIT`, and a conflict once its retries run out.
[NEEDS CLARIFICATION: Q1, the syntax: a command annotation or a per-branch response, and the annotation's name, given that `returns` already means `one`, `list` or `page` on a read model's `@query`.]
[NEEDS CLARIFICATION: Q2, what a response may name: a recorded event, a named shape built from event fields, or both.]

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the command holds its declared response as FR-003 states, and `annotations` holds no raw entry for it.
2. **Given** a command with no declared response, **When** it is parsed, validated and drawn, **Then** every output is byte for byte the same as today.
3. **Given** a malformed response annotation, such as one with no name, **When** the model is parsed, **Then** parsing fails on the command's line, naming the allowed forms.
4. **Given** the model above, **When** `parse -f json` runs, **Then** the command carries its response at `commands[].returns` (name pending Q1).

---

### User Story 2 - Know what the caller gets on every outcome (Priority: P1)

A reader of the swipe command can tell what the caller receives on each outcome: the match, a plain swipe, a refusal code, or a conflict.

**Why this priority**: A response that holds on one branch and not another is the main way a declared response can mislead the app that relies on it.

**Independent Test**: For the dating model, list what each of the four outcomes returns, read from the parsed model and the docs.

[NEEDS CLARIFICATION: Q3, how a response relates to reject codes and to `@conflict(fail)`: whether a refusal and a conflict return their code implicitly, or must be declared.]

**Acceptance Scenarios**:

1. **Given** the dating model, **When** the match branch runs, **Then** the caller receives the declared response.
2. **Given** the dating model, **When** the default branch runs, **Then** the caller receives what Q1 decides for a branch that does not record the declared event.
3. **Given** the dating model, **When** `reject DAILY_LIMIT` runs, **Then** the caller receives `DAILY_LIMIT` as Q3 decides.
4. **Given** a command with `@conflict(fail)`, or a retry bound that runs out, **When** its write fails, **Then** the caller receives the conflict as Q3 decides.

---

### User Story 3 - Be told when a response cannot be produced (Priority: P1)

A modeler declares a response the command cannot produce, and `validate` reports it.

**Why this priority**: The issue asks for this check: the returned event is one the command can record, and returned fields are supplied.

**Independent Test**: Validate one model per mistake below and confirm exactly one finding on the command's line.

[NEEDS CLARIFICATION: Q4, what `validate` checks, at which severity, and what counts as a source of a returned field.]

**Acceptance Scenarios**:

1. **Given** a response naming an event no branch of the command records, **When** the model is validated, **Then** one finding on the command's line names the event and the events the command records.
2. **Given** a named shape whose field nothing supplies, **When** the model is validated, **Then** one finding on the command's line names the field (if Q2 allows shapes).
3. **Given** the dating model as written, **When** it is validated, **Then** no finding is reported for its response.

---

### User Story 4 - See a response on the board and on routes (Priority: P2)

A reader opens the board and sees what a command returns, without reading the source; a tool that lists a command's route sees what that route returns.

**Why this priority**: The issue asks how routes and the board show a response.

**Independent Test**: Draw the board for the dating model and inspect the swipe command box; run `triggers` on a model where the swipe has `@trigger(type=endpoint, route="POST /swipes")`.

There is no separate routes output in the CLI today.
A route is written as `@trigger(type=endpoint, route="POST /swipes")` on a command, listed by the `triggers` command, and checked by `trigger-route` (core) and `route-duplicate` (`--profile slicerm`).
SliceRM reads the model through the library, so it sees a response through the parsed command and `parse -f json`.

[NEEDS CLARIFICATION: Q5, how the board and routes show a response.]

**Acceptance Scenarios**:

1. **Given** the dating model, **When** the board is drawn, **Then** the swipe command shows its response as Q5 decides.
2. **Given** a model with no declared response, **When** any diagram is drawn or `triggers` runs, **Then** the output is byte for byte the same as today.

---

### User Story 5 - Read about responses in the docs (Priority: P3)

The docs explain how a command declares what it returns, what each outcome returns, and the new checks.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the section and run its example through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up Commands, **Then** the response is explained with a working example that parses and checks.

---

### Edge Cases

- A branch that records the declared event and one that does not: the default branch of the swipe records only `swiped-right`; what it returns follows Q1.
- An `--[always]-->` event: it is recorded with whichever branch runs, so a response may name it and every non-refusing branch produces it.
- A command written twice with the same actor and name, which the board joins into one box: each block keeps its own response, as each keeps its own `@append` today; the board's grouping keeps each block's response rather than letting a later block overwrite an earlier one.
- A command whose every branch refuses: it records nothing, so a response naming an event is reported by validate (Q4).
- A command that records the same event on several branches with different payloads: the response names the event; a shape reads the fields of the payload the branch that ran recorded.
- A policy rule that calls a command: the policy is the caller; this ticket does not model what a policy does with the response.
- A read model's `@query(returns=one|list|page)` keeps its meaning; the command response is a different annotation or position (Q1).

## Clarifications

_Pending: Q1 to Q5 above._

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST let a command declare what its caller receives. [NEEDS CLARIFICATION: Q1 syntax and Q2 what it may name.]
- **FR-002**: Each outcome of a command MUST have a defined response: a branch that records events, a branch that refuses with `reject CODE`, and a failed write under `@conflict`. [NEEDS CLARIFICATION: Q3.]
- **FR-003**: The parser MUST take the response out of `annotations`, as #85 takes `append` and `conflict`, and store it as a typed field on the command that is present only when written. `parse -f json` MUST carry it at `commands[].returns`, or the name Q1 picks. A command without a response MUST have no such key, so `parse` output is unchanged.
- **FR-004**: Malformed response syntax, and more than one response annotation on one command line, MUST be parse errors on the command's line, naming the allowed forms.
- **FR-005**: `validate` MUST report a response the command cannot produce. [NEEDS CLARIFICATION: Q4 rules, severities and field sources.]
- **FR-006**: The board and routes MUST show a declared response. [NEEDS CLARIFICATION: Q5.] Nothing is drawn or listed for a command with no response.
- **FR-007**: A model with no response annotation MUST produce byte for byte today's output in every command, format and guarantee golden, except the `rules` command output and `docs/RULES.md`, which gain the new rules. `site/eventline.js` is rebuilt with `node scripts/build-site.js`.
- **FR-008**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-009**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, a "Responses" part under Commands after Append conditions, the response in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, a "Response" entry; in `docs/EVENT-MODELING.md`, a line where the write side is described, if it fits; in `EVENTLINE-AXI.md`, any command output that changes beyond JSON.
- **FR-010**: The playground highlighter, the modeling app editor and the docs site grammar MUST color the new annotation, if they do not already color every annotation.
- **FR-011**: The library path from `lib/index.js` MUST stay pure, and changed P0 functions MUST stay within the performance budget, measured with `node scripts/bench.js` before and after.

### Key Entities

- **Response**: what a command's caller receives when the command runs; pending Q1 to Q3, a recorded event, a named shape built from recorded fields, a reject code or a conflict.
- **Command**: today's command gains a response field, present only when written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The dating decision parses with a declared response, and validates with no finding for it.
- **SC-002**: Each malformed form in FR-004 produces a parse error on the command's line.
- **SC-003**: Each mistake in User Story 3 produces exactly one finding on the command's line.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged except as FR-007 lists; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- The response is what the write side knows at once; it does not read a read model, so it never lags.
- Step scenarios (`then [...]`, `then reject CODE`) do not gain a `then returns ...` form in this ticket.
- How a transport encodes the response (status codes, JSON) is not modeled.
- The version is set at merge, and the release note goes in the PR body.
