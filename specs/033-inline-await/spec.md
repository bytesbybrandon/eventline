# Feature Specification: Report a position wait on an inline read model

**Feature Directory**: `specs/033-inline-await`

**Created**: 2026-12-16

**Status**: Implemented

**Input**: User description: "Issue #125 (https://github.com/bytesbybrandon/eventline/issues/125): report `@awaits` on a read model declared `@update(inline)`, on the read model's line, with a fix that says to drop the wait or declare the read model `@update(async)`; leave a read model with no `@update` unchecked; decide the severity and profile in the spec; regenerate `docs/RULES.md` and rebuild the site within the 60 kB bundle budget."
It follows #88 ([specs/023-read-your-writes](../023-read-your-writes/spec.md)), which added `@position` on commands and `@awaits(...)` on read models, and #86 ([specs/022-readmodel-update](../022-readmodel-update/spec.md)), which added `@update(inline|async)` on read models.
A read model declared `@update(inline)` is updated in the same transaction as the write that records its events, so it is already current when the command returns.
A position wait on it waits for nothing, so the model states two things that do not fit together.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Be told when a read model waits for a write it already holds (Priority: P1)

A modeler declares `readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @update(inline) @awaits(swipeRight)`.
The read model is current as soon as `swipeRight` returns, so the wait does nothing.
`validate` reports it on the read model's line, names the read model and its awaited commands, and says to drop the wait or declare the read model `@update(async)`.

**Why this priority**: This is the contradiction the issue asks the checker to catch.

**Independent Test**: Check the model below and read the finding.

```text
// fragment: dating swipe with an inline read model that waits
actor user
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @position
  --[default]--> [pair-matched { swiperId, targetId }]

readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @update(inline)
  @awaits(swipeRight)
```

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is checked, **Then** exactly one `inline-await` warning is reported on the read model's line, naming `Matches` and `swipeRight`, and giving the fix: drop `@awaits`, or declare the read model `@update(async)`.
2. **Given** the model above plus `user -> likeProfile(swiperId, targetId) @position` recording `pair-matched { swiperId, targetId }`, and the read model with `@awaits(swipeRight, likeProfile)`, **When** it is checked, **Then** exactly one `inline-await` warning is reported, naming both commands in written order.
3. **Given** the model above written with the short form `view Matches(swiperId) = ...` instead of `readmodel`, **When** it is checked, **Then** the same single `inline-await` warning is reported.
4. **Given** the read model carries `@accept(rule="inline-await", reason="...")`, **When** it is checked, **Then** the finding is accepted as for any rule, and no `accept-unused` is reported.

---

### User Story 2 - Waits on async or undeclared read models stay quiet (Priority: P1)

A modeler declares `@awaits` on a read model declared `@update(async)`, as `examples/swipe-right.dsl` and `docs/CONSISTENCY.md` do, or on a read model with no `@update`, as the "Read your own writes" block of `docs/LANGUAGE.md` does.
No `inline-await` finding is reported, because an async read model can lag and a read model with no `@update` does not state how it keeps up.

**Why this priority**: The check rests only on what the model states, and every shipped model that waits must stay as it is.

**Independent Test**: Check every shipped example and docs code block and confirm no `inline-await` finding.

**Acceptance Scenarios**:

1. **Given** the model of User Story 1 with `@update(async)`, **When** it is checked, **Then** no `inline-await` finding is reported.
2. **Given** the model of User Story 1 with no `@update`, **When** it is checked, **Then** no `inline-await` finding is reported.
3. **Given** a read model declared `@update(inline)` with no `@awaits`, **When** it is checked, **Then** no `inline-await` finding is reported.
4. **Given** a model with no read model that is both `@update(inline)` and `@awaits`, **When** it is checked, drawn and listed, **Then** every output is byte for byte the same as before this change, except the `rules` listing and `docs/RULES.md`, which gain `inline-await`.

---

### Edge Cases

- The awaited name is no command, or a command without `@position`: `unknown-await` fires as today, after the `inline-await` warning.
- The awaited command records no event the read model folds: `unrelated-await` fires as today, after the `inline-await` warning.
- An inline read model that waits and also folds an event from another store gets `inline-foreign-event` as today, and `inline-await` also fires.
- `@position` on a command that only inline read models await is not reported: the command still returns its position, and the caller may use it elsewhere.
- Several read model lines of the same name are checked each on its own line, as `unknown-await` and `unrelated-await` are.
- A `from [...]` read of the read model, `@strong` or otherwise, does not change the check; `strong-async-read`, `lagging-guard` and `freshness` behave as today.
- The board and the `triggers` listing keep showing `awaits ...` on the read model as today; the check adds a finding only.

## Clarifications

### Session 2026-12-16

- Q: What are the rule's name, severity, profile and category? → A: `inline-await`, warn, core, references.
- Q: One finding per read model, or one per awaited command? → A: One per read model, naming every awaited command.
- Q: What happens to `unknown-await`, `unrelated-await` and `inline-foreign-event` on the same read model? → A: All rules fire independently, and the `inline-await` finding is listed first among the wait warnings: before that read model's `unknown-await` and `unrelated-await` findings.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A new core rule `inline-await` (warn, category `references`) MUST report a read model line, written with `readmodel` or the short form `view`, that is declared `@update(inline)` and carries `@awaits(...)`.
- **FR-002**: The finding MUST be reported on the read model's line, MUST name the read model and the awaited commands, and MUST say to drop the wait or declare the read model `@update(async)`. It MUST be one finding per read model line, naming every awaited command in written order.
  The message reads `Read model "<name>" is @update(inline), so it is already current when the write returns, and @awaits(<commands>) waits for nothing. Drop @awaits, or declare the read model @update(async).`, where `<commands>` is the awaited names in written order joined with `, `, as in `@awaits(swipeRight, likeProfile)`.
  The catalogue entry has the title `A read model updated inline waits for a position`, the reason `A read model declared @update(inline) is updated in the same transaction as the write that records its events, so it is already current when the command returns. A position wait on it waits for nothing.`, and the fix `Drop @awaits, or declare the read model @update(async) if a projector updates it after the write.`
- **FR-003**: A read model declared `@update(async)`, or with no `@update`, MUST NOT be checked by `inline-await`.
- **FR-004**: `@accept(rule="inline-await", reason="...")` on the read model MUST accept the finding like any other rule.
- **FR-005**: `inline-await` MUST fire independently of `unknown-await`, `unrelated-await` and `inline-foreign-event`, which MUST behave as today. For one read model, the `inline-await` finding MUST come before that read model's `unknown-await` and `unrelated-await` findings: it is emitted first in `awaitIssues` for each read model, so `inline-foreign-event` and every other read model finding keep their current place.
- **FR-006**: The rule MUST be in `lib/rules/catalogue.js` with a bad and a good example, with `docs/RULES.md` regenerated by `node scripts/build-rules-doc.js` and the site rebuilt by `node scripts/build-site.js`.
  The bad example starts with `// counterexample`.
  The good example MUST be a complete model that produces no finding at all under the core profile, so it teaches a whole model and not only the fix.
  It is this model, which declares the actor, puts the command in a declared boundary and gives it a fact in `on [...]` so `command-inputs` stays quiet:

  ```text
  actor user
  event pair-matched { swiperId, targetId }
  boundary Swiper(swiperId)

  user -> swipeRight(swiperId, targetId) in Swiper(swiperId) @position
    on [pair-matched*(swiperId) as matches]
    --[default]--> [pair-matched { swiperId, targetId }]
  readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @update(async) @awaits(swipeRight)
  ```

  The bad example is the same model with `@update(inline)`, so the two differ only in the update mode.
  `test/inline-await.test.js` MUST assert that the good example has no finding under the core profile and the bad example has exactly one, `inline-await`.
- **FR-007**: The language reference MUST say, in "Read your own writes" next to `unknown-await` and `unrelated-await`, that a wait on a read model declared `@update(inline)` is reported and why, and the consistency guide's sentence that names the wait checks in "Reading your own write" MUST name `inline-await` too.
- **FR-008**: Every shipped example and every docs code block, including `examples/swipe-right.dsl` and the `docs/CONSISTENCY.md` models, MUST produce no `inline-await` finding, and their models MUST stay unchanged; a docs block that starts with `// counterexample`, such as the rule's own bad example in `docs/RULES.md`, is meant to report and is skipped. `test/inline-await.test.js` MUST follow `test/docs-examples.test.js`: it skips every block that starts with `// fragment` or `// counterexample`, and parses and checks every other block and every `examples/*.dsl` for `inline-await` findings.
- **FR-009**: The library path stays pure. After `node scripts/build-site.js`, `site/eventline.js` MUST stay at or under the 60,000-byte gzip budget that `test/site.test.js` measures, and the PR MUST state its exact gzip size in bytes.

### Key Entities

- **Inline wait**: a read model line that states both `@update(inline)` and `@awaits(...)`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In `test/inline-await.test.js`, which counts only `inline-await` findings (other rules may land in parallel), the User Story 1 model produces exactly the findings FR-002 sets, on the read model's line, and the same model with `@update(async)`, with no `@update`, or with no `@awaits` produces none.
- **SC-002**: In `test/inline-await.test.js`, `@accept` with a reason accepts the finding, and the `unknown-await`, `unrelated-await` and `inline-foreign-event` findings on an inline read model match what FR-005 sets.
- **SC-003**: In `test/inline-await.test.js`, no shipped example and no docs code block other than a `// counterexample` produces an `inline-await` finding; `test/read-your-writes.test.js`, `test/readmodel-update.test.js` and `test/consistency-guide.test.js` pass unchanged; and `npm test` passes with no golden regenerated.
- **SC-004**: The P0 edit loop stays under 50 ms at 30 kB of DSL, as `node scripts/bench.js` measures, run before and after with both tables in the PR.

## Assumptions

- The check reads only what the model states: the read model's `@update` and `@awaits`.
- No new syntax is needed: both annotations already parse.
- An existing model that states `@update(inline)` and `@awaits` on one read model gains a finding; the release note says so. No shipped model does.
