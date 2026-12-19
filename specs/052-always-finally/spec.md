# Feature Specification: always works like finally

**Feature Directory**: `specs/052-always-finally`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Issue #185 (https://github.com/bytesbybrandon/eventline/issues/185): always works like finally: no missing-default, and warn when a branch repeats an always event. Define `always` like `finally`, so its events are recorded even when no guarded branch matches, and a refusing branch still records nothing. `missing-default` does not fire on a command with an `always` edge. A new rule warns when a branch records the same event as the `always` edge. Anything that reads which events a command can record treats the no-match case as recording the `always` events."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A guarded branch plus always needs no default (Priority: P1)

A modeler writes a command whose every request records one event, and whose large requests record a second one:

```text
User -> requestRefund(orderId, details, requestId: orderId)
  -[details.amount > $50.00]-> [refund-maximum-exceeded { requestId }]
  -[always]-> [refund-requested { requestId, orderId, details }]
```

`validate` reports no `missing-default`, because a request that matches no guard still records `refund-requested`.

**Why this priority**: this is the reported false warning, and the obvious way to silence it records an event twice.

**Independent Test**: Run `validate` on the model above.

**Acceptance Scenarios**:

1. **Given** the model above, unchanged, **When** `validate` runs, **Then** there is no `missing-default` finding.
2. **Given** the model above plus `-[default]-> []`, **When** `validate` runs, **Then** there is neither a `missing-default` finding nor the new repeated-event finding.
3. **Given** a command with guarded branches, no default and no `always` edge, **When** `validate` runs, **Then** `missing-default` fires exactly as today.

---

### User Story 2 - A branch that repeats an always event is flagged (Priority: P1)

A modeler who answered the old warning with `-[default]-> [refund-requested { ... }]` learns that the default branch and the `always` edge both record `refund-requested` in one write.

**Why this priority**: the event is recorded twice, which is never what the author meant.

**Independent Test**: Run `validate` on the model of US1 plus `-[default]-> [refund-requested { requestId, orderId, details }]`.

**Acceptance Scenarios**:

1. **Given** that model, **When** `validate` runs, **Then** one warning names `refund-requested` and the default branch, on the default branch's line, and suggests removing the event from the branch.
2. **Given** a guarded branch that records an event its command's `always` edge also records, **When** `validate` runs, **Then** the warning names the event and the branch by its guard.
3. **Given** a command with no `always` edge, **When** `validate` runs, **Then** the new rule never fires.

---

### User Story 3 - Everything that reads what a command records agrees (Priority: P2)

A modeler whose command has no default and an `always` edge sees the `always` events counted wherever eventline asks what the command can record: the returns checks, the position check, the read-your-writes check and `no-events`.

**Why this priority**: a rule that still treated the no-match case as recording nothing would contradict the language and raise false findings.

**Independent Test**: Check a command whose only guarded branch refuses, with an `always` edge and `@returns` of the `always` event.

**Acceptance Scenarios**:

1. **Given** `-[x]-> reject NO` and `-[always]-> [e { id }]` with no default, **When** `validate` runs, **Then** neither `no-events` nor `missing-default` fires, and `@returns(e)` gets no `unknown-return`.
2. **Given** `-[x]-> reject NO`, `-[default]-> reject LATER` and an `always` edge, **When** `validate` runs, **Then** `no-events` fires as today, because no outcome records anything.
3. **Given** `-[x]-> []` and an `always` edge with no default, **When** `validate` runs, **Then** `no-events` does not fire, because the empty branch and the no-match case both record the `always` events.

---

### Edge Cases

- A command whose every guarded branch refuses, with an `always` edge and no default, reads "refuse if x, else record the `always` events" and gets no `no-events` or `missing-default`.
- A command written as `-[default]-> []` beside an `always` edge stays legal and gets no finding.
- A command with only an `always` edge stays a parse error, because a default branch already says "always record".
- The same event recorded twice by a branch with different fields from the `always` edge still counts as repeated: the rule matches event names.
- A command written in several blocks: each block is one write, so the new rule and the `always` exemption from `missing-default` look at the block's own `always` edge.
- A shape in `@returns` built from an `always` event is checked for its fields in the no-match case too, when the command has no default.
- The check is static and never reads a guard: a block whose guards are `x` and `!x`, both refusing, with no default counts as able to record its `always` events, and so does a block with a recording branch after its default.

## Clarifications

### Session 2026-12-19

- Q: What is the new rule's id? → A: `always-repeated`.
- Q: A command whose guarded branches all refuse, with `always` and no default: valid "refuse if x, else record", or still `no-events`? → A: Valid; `no-events` fires only when no outcome can record anything.
- Q: Does a command with only an `always` edge stay a parse error? → A: Yes.
- Q: Fix the parser's `eventLine` gap (a reserved-name clash with an event recorded only on an `always` edge reports "line undefined") here or in a follow-up? → A: Here, with one line and a test.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: LANGUAGE.md MUST define `always` like `finally`: its events are recorded in the same write as whichever branch runs, and also when no guarded branch matches. A refusing branch records nothing, including the `always` events. The sentence that says `default` is still needed beside `always` MUST go, and the guard rules ("Explicit Fallback") MUST say a command with an `always` edge needs no default. The `@returns` bullets (the caller receives what "the branch that ran" recorded, a shape's fields, a refusal) and the `@position` bullet (which outcomes return a position) MUST say that when no guarded branch runs, the caller gets the response built from the `always` recording.
- **FR-002**: `missing-default` MUST NOT fire on a command block that has an `always` edge. It MUST fire exactly as today on every other block. `-[default]-> []` stays legal.
- **FR-003**: A new core rule `always-repeated` with severity `warn` MUST report each branch of a command block that records an event, by name, that the block's `always` edge also records. It reports once per branch and event, on the branch's line. The message MUST name the command, the event and the branch (`default`, or the guard as written) and suggest removing the event from the branch.
- **FR-004**: One model function MUST decide whether a command block's `always` events can be recorded: yes when some branch of the block does not refuse, or when the block itself has no default branch. `Model.recordedEvents` MUST use it, so `unknown-return`, `@position`, `unknown-await` and `unrelated-await` count the no-match case. This is per block, as `Model.recordedEvents` is today. `missing-default` stays per caller for a block without `always`: it fires unless some block of the same actor and command has a default (`core.js` facts `withDefault`, the #62 test in `test/repeated-commands.test.js`), and that behaviour is unchanged. A block with an `always` edge never gets `missing-default`, whatever its sibling blocks hold.
- **FR-005**: `no-events` MUST fire only when the command can record no event at all, judged by `Model.recordedEvents`. Its `always` message MUST say that every outcome refuses, rather than that every branch refuses.
- **FR-006**: When no guarded branch runs, the caller MUST get the response built from the `always` edge's events: the first `@returns` alternative the `always` edge records, with `@position` added as for a branch that records. One shared model helper MUST compute it, and it is null for a block with a default or without an `always` edge. `Model.responseOf` stays branch-only, and its signature, which `lib/index.js` exports, does not change. `unsourced-return-field` MUST check this no-match response and name its source `always`. No other reader needs it: `@position` and `unknown-return` use `Model.recordedEvents` (FR-004).
- **FR-007**: These readers MUST NOT change:
  - Through `Model.recordings`, the union of the branches and the `always` edge, so they already count `always` events whatever runs: the summary and event index, `Model.boundaryEvents`, the `commands` and `deps` listings, the profile rules (scenarios, payloads, slices, unsourced fields), `tags-on-recording`, the system diagrams, and the board with its command order and route labels (an event on the `always` edge reads `always`).
  - Per written recording, independent of which outcome runs: `confidence-level` walks every branch and the `always` edge in place (it checks each `@confidence` where it is written, so the no-match case adds nothing to check).
  - Per branch, where the no-match case has no branch: `many-events` (the default branch's own list), `default-rejects`, the board's refusal labels, and `Model.responseOf`.
- **FR-008**: The catalogue entries for `missing-default`, `no-events`, `unknown-return` and `unknown-await` MUST say how `always` changes them (FR-013 for the last two), `docs/RULES.md` MUST be regenerated, and LANGUAGE.md MUST name the new rule beside the `always` section. Docs stay one sentence per line with no em dashes.
- **FR-009**: Every example and every guarantee golden MUST stay unchanged. No shipped example has an `always` edge.
- **FR-010**: The browser bundle MUST stay within its 64,000-byte gzip budget; the PR reports its size before and after.
- **FR-011**: No version bump; the release note goes in the PR body. The change is a minor release: one rule fires less, one fires in a new case, and one rule is new.
- **FR-012**: The parser's clash message for a reserved name that matches an undeclared event MUST give the line of an `always` edge that records the event, instead of `line undefined`.
- **FR-013**: `unknown-return` MUST say the command "records nothing, because every outcome refuses or records no event" in place of "because every branch refuses", which is wrong for a `-[x]-> []` branch. `unknown-await` MUST say the command "can record nothing" in place of "never records". Their catalogue `why` text MUST say the same: `unknown-return`'s MUST count `always` events when some branch does not refuse or when no guarded branch matches, and `unknown-await`'s MUST name a command that can record nothing.
- **FR-014**: `test/open-catalogue.test.js` pins the catalogue to the released 1.22 fixture. Its exception list MUST grow to allow the new `always-repeated` entry and the reworded `missing-default`, `no-events`, `unknown-return` and `unknown-await` entries; `test/fixtures/rules-1.22.json` MUST NOT change, because it pins the released catalogue.
- **FR-015**: These existing assertions in `test/always.test.js` change on purpose:
  - Line 58: `nav` and `repeated` gave the same findings. Now `nav`'s findings MUST equal `repeated`'s with its `missing-default` removed, because only `repeated` lacks an `always` edge.
  - Line 65: the all-refusing command with a refusing default still gets `no-events`, and the assertion MUST match the new message (every outcome refuses) in place of "always events are never recorded".
  - Line 67: `nav` got `missing-default` ("always is not a default"). Now it MUST get none.
  - `test/read-your-writes.test.js` line 111: the `unknown-await` message for a command whose every outcome refuses MUST match `/can record nothing/` in place of `/never records/`.

### Key Entities

- **Command block**: `{ branches, always, returns, position, line }`; `always` is `{ emits, line }` or null.
- **Finding**: `{ severity, rule, message, line }`; the new rule adds one catalogue entry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The four acceptance rows of issue #185 each have a test that passes: the refund model has no `missing-default`; plus `-[default]-> [refund-requested { ... }]` gets exactly one new warning naming `refund-requested` and `default`; plus `-[default]-> []` gets neither; a command without `always` gets `missing-default` as today.
- **SC-002**: `npm test` passes from the root with every guarantee golden byte for byte unchanged.
- **SC-003**: The edit loop at 30 kB in `node scripts/bench.js` stays within 5% of main.
- **SC-004**: A reserved name that clashes with an event recorded only on an `always` edge gets a parse error naming that edge's line.
