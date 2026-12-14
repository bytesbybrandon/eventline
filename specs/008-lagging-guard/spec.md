# Feature Specification: Warn when a rule is guarded by a value from a lagging read model

**Feature Directory**: `specs/008-lagging-guard`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #89 (https://github.com/bytesbybrandon/eventline/issues/89): warn when a guard condition uses a value read with `from [...]` and the read is not `@strong`; keep reference data quiet; point the fix at reading events in `on [...]`."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Be warned when a rule rests on a read model alone (Priority: P1)

A modeler writes a decision whose guard checks only a value from a read model, such as a username uniqueness check against a usernames read model, or a webhook dedup check against a dedup read model.
The read model may lag the events, so two requests can both pass the check.
`validate` warns, names the command, the read model and the guard, and points to reading the events with a `*` fact in `on [...]` and branching on their count.

**Why this priority**: This is the defect the ticket is about: a model that looks safe and is not.

**Independent Test**: Check a command with `from [Usernames(username) as names]` and `--[names.taken]--> reject TAKEN`, and read the warning.

**Acceptance Scenarios**:

1. **Given** a command that reads `Usernames(username) as names` without `@strong` and has a guard `names.taken`, **When** it is checked, **Then** a `lagging-guard` warning names the command, `Usernames` and the guard, and suggests a `*` fact with a `count(...)` guard.
2. **Given** the same read marked `@fresh<10s>` or `@eventual`, **When** it is checked, **Then** the warning still fires, because both admit lag.
3. **Given** the same read marked `@strong`, **When** it is checked, **Then** no `lagging-guard` warning fires.
4. **Given** a read model with no alias, **When** a guard uses its name, **Then** the guard counts as using it.

---

### User Story 2 - Reference data stays quiet (Priority: P1)

A modeler uses a read model for reference data, such as a tier limit or a price, inside a guard that also counts events, such as `count(request-logged) >= tier.limit`, or only to fill an event field.
No warning fires, because the rule the decision protects is enforced by the events it reads.

**Why this priority**: A warning on every read model would be noise and train people to ignore it.

**Independent Test**: Check the rate-limiter example and confirm no `lagging-guard` warning.

**Acceptance Scenarios**:

1. **Given** a guard that uses a read model value and also names an event the command reads in `on [...]`, **When** it is checked, **Then** no `lagging-guard` warning fires for that read.
2. **Given** a read model value used only in event fields, **When** it is checked, **Then** no `lagging-guard` warning fires.
3. **Given** a command with `@accept(rule="lagging-guard", reason="...")`, **When** it is checked, **Then** the warning is accepted as for any rule.

---

### User Story 3 - One finding per risky read, not two (Priority: P2)

When `lagging-guard` fires for a read, the info-level `freshness` hint does not also fire for that read; for other reads, `freshness` behaves as today.

**Why this priority**: Two findings for one problem is noise.

**Independent Test**: Check a command with one guarded read and one reference read, both without a stance.

**Acceptance Scenarios**:

1. **Given** a read without a stance that triggers `lagging-guard`, **When** it is checked, **Then** `freshness` does not fire for it.
2. **Given** a reference read without a stance, **When** it is checked, **Then** `freshness` fires as today.

---

### Edge Cases

- A guard that names a read model value and an event the command does not read in `on [...]`: the event does not count, so the warning fires.
- Several guards use the same read: one warning for the read, naming the first such guard.
- A `--[default]-->` branch has no condition and never counts as using a read.
- An `always` edge is not a guard and never counts.
- A read model name or alias inside a longer word, such as `request` inside `request-logged`, does not count.
- One guard that uses two reads counts for each.

## Clarifications

### Session 2026-12-14

- Q: What should happen to the shipped payment webhook example, which the warning flags? → A: Fix it to read events and branch on their counts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A new core rule `lagging-guard` (warn) MUST fire once per command `from [...]` read when at least one guard uses that read, at least one of those guards names no event read in the command's `on [...]`, and the read is not `@strong`. `default` branches and the `always` edge are not guards. Policies are out of scope, as for `freshness`.
- **FR-002**: A guard MUST count as using a read when it contains the read's alias, or the read model's name when there is no alias, as a whole word, where letters, digits, `_` and `-` are word characters. A guard names an event the same way, by the event's name or its alias in `on [...]`.
- **FR-003**: The finding MUST be reported on the command's line, MUST name the command, the read model and the first guard that uses the read and names no event, and MUST suggest reading the events with a `*` fact in `on [...]` and branching on `count(...)`, or marking the read `@strong` when the read model is updated in the same write.
- **FR-004**: `@accept(rule="lagging-guard", reason="...")` MUST accept the finding like any other rule.
- **FR-005**: `freshness` MUST NOT fire for a read that triggers `lagging-guard`, and MUST behave as today otherwise.
- **FR-006**: The rule MUST be in `lib/rules/catalogue.js`, with `docs/RULES.md` regenerated. The language reference MUST mention it where it describes freshness, MUST replace the advice to mark a duplicate check `from [Existing(id) @optional]` with a pointer to Absence checks, and MUST state that a guard that does not name the read, such as a bare `shortUrlExists`, is not caught. The rate-limiter guards in `docs/GLOSSARY.md` and `docs/INTERVIEW_SIMULATION.md` that write `count` or `request-count` MUST name the event, as `count(request-logged)`.
- **FR-007**: `examples/payment-webhook.dsl` MUST decide duplicates and "already captured" by reading `payment-captured*` facts in `on [...]` and branching on their counts, and its "dedup unavailable" fallback command and `WebhookDedupView` MUST be removed. `docs/EXAMPLES.md`, the practice prompt in `site/app/prompts.json` (which drops its "dedup-down" requirement), the tests that use the example and its golden MUST follow.

### Key Entities

- **Guarded read**: a `from [...]` read that at least one guard uses.
- **Reference read**: a read whose every using guard also names an event read in `on [...]`, or a read no guard uses.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In `test/lagging-guard.test.js`, a username model and a webhook dedup model each produce exactly one `lagging-guard` warning, and none of the shipped examples or the docs code blocks produces any.
- **SC-002**: Adding `@strong` to the risky read removes the warning, and adding `@accept` with a reason accepts it.
- **SC-003**: All existing tests pass, with only goldens that gain the new finding regenerated and reviewed.
- **SC-004**: Check time stays within the P0 budget, measured before and after.

## Assumptions

- `lagging-guard` sits in the core rule set, because a stale uniqueness check is a correctness problem in every profile.
- "Names an event read in `on [...]`" means the guard contains the event's name as a whole word, as in `count(request-logged)`.
- Existing models that rest a rule on a lagging read model gain a warning; the release note says so.
- The rule cannot see whether a read model is updated in the same write as the events; `@strong` is how the model says so.
