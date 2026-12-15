# Requirements Checklist: read model update modes

**Purpose**: Test whether the requirements for #86 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the full syntax of `@update(...)` specified, with its allowed values and the meaning of each, including no annotation? [Completeness, Spec §FR-001]
- [ ] CHK002 Is every malformed form that is a parse error listed, including no value, an unknown value, a keyed or quoted value, and a repeated `@update`? [Completeness, Spec §FR-002] (Reviewer: §FR-002 does not say whether the angle form `@update<inline>`, which the annotation parser accepts as a plain string, or two positional values such as `@update(inline, async)` are parse errors.)
- [x] CHK003 Are the shape and placement of `update` in the parsed read model and `parse -f json` specified, and is it stated that `annotations` keeps no raw entry and that `@update` elsewhere stays an ordinary annotation? [Completeness, Spec §FR-003]
- [ ] CHK004 Are the id, profile, severity, category, line, message content and repeat count of `inline-foreign-event` and `strong-async-read` specified? [Completeness, Spec §FR-005, §FR-006] (Reviewer: §FR-005 says the `inline-foreign-event` message names "where it is recorded" but not how it names several other contexts or the part of the model outside any context.)
- [x] CHK005 Is the meaning of `@strong`, `@eventual` and `@fresh<d>` against each update mode stated, including that a position wait (#88) does not satisfy `@strong`? [Completeness, Spec §FR-004]
- [x] CHK006 Are the documentation changes listed file by file, including the corrected glossary sentence? [Completeness, Spec §FR-011, User Story 5]

## Clarity

- [x] CHK007 Is "same store" defined so that every event's case is decidable: recorded in the read model's context, only in another, in both, only outside any context, by a policy, by an external actor's command, or by nothing in the model? [Clarity, Spec §FR-005, Edge Cases]
- [ ] CHK008 Are the sub labels and arrows of the containers, deployment and data flow diagrams given exactly, including a cached read model and an inline read model whose events no command records? [Clarity, Spec §FR-008, User Story 4] (Reviewer: §FR-008 draws the containers arrow from `Command API` even when no command records any folded event, unlike the data flow fallback, and does not say how the data flow arrow labels are clipped or what happens to events a policy records.)
- [ ] CHK009 Is it clear which `lagging-guard` and `freshness` findings change for each pair of update mode and read freshness, and what the new `lagging-guard` text says? [Clarity, Spec §FR-007, §FR-010] (Reviewer: §FR-010 gives no exact new `lagging-guard` wording, and does not say whether the `@strong` remedy stays or whether an async read model also gets the `@update(inline)` advice.)

## Consistency

- [ ] CHK010 Is the byte-for-byte promise in §FR-009 consistent with the parse output in §FR-003, the diagram changes in §FR-008 and the rule changes in §FR-007? [Consistency, Spec §FR-003, §FR-007, §FR-008, §FR-009] (Reviewer: §FR-010 changes the `lagging-guard` message, which appears in the guarantee golden `test/fixtures/guarantee/forms.json`, so it contradicts §FR-009 and the "findings unchanged" sentence of §FR-007 for models with no `@update`.)
- [x] CHK011 Are the Clarifications, the Edge Cases and the requirements consistent on regions, policy reads and position waits? [Consistency, Spec Clarifications, Edge Cases, §FR-004, §FR-006]
- [x] CHK012 Does the URL shortener example satisfy every requirement it illustrates, validating with no finding from the new rules? [Consistency, Spec User Story 1, §SC-001]

## Acceptance criteria and scope

- [x] CHK013 Is each acceptance scenario measurable with one model and one command, with exactly one finding of the named rule where a finding is expected? [Measurability, Spec User Stories 2 and 3, §SC-003]
- [x] CHK014 Is what stays out of scope stated: policy reads, the lag bound of an async read model, replication lag, position waits and the board? [Scope, Spec Assumptions, Edge Cases, §FR-008]
- [x] CHK015 Are the purity of the `lib/index.js` path, the performance budget of changed P0 functions and the release note required? [Non-functional, Spec §FR-013, §FR-014]
