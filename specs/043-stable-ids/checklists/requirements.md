# Requirements Checklist: optional stable ids

**Purpose**: Test whether the requirements for #154 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is every element of the issue's table given its exact `@id` placement and output field, including actors, services, contexts, bare event declarations, read-model starts and workers? [Completeness, Spec §FR-001]
- [x] CHK002 Is every statement that cannot carry `@id` (system, scenario, emission, fact) given its outcome, with the message where it is an error? [Completeness, Spec §FR-007, §Edge Cases]
- [x] CHK003 Is every malformed id form (spaces, uppercase, leading digit, underscore, over 64 characters, several values, key=value, angle brackets, empty, bare) covered by a requirement or scenario? [Completeness, Spec §FR-005, §US2]
- [x] CHK004 Is the identity of every kind of element stated, so `duplicate-id`, `id-conflict` and `id-coverage` count elements the same way? [Completeness, Spec §FR-010]
- [x] CHK005 Are each of the three rules given a profile, severity, category, title, why, fix, bad and good example and catalogue position? [Completeness, Spec §FR-012]
- [x] CHK006 Are the documentation changes (new language section, grammar, notes and annotations section, regenerated rules page) all required? [Completeness, Spec §FR-013, §FR-012]

## Clarity

- [x] CHK007 Is it clear which block carries the `id` field when only some blocks of one element write `@id`? [Clarity, Spec §FR-002, §US3 scenario 4]
- [x] CHK008 Are the message texts and the line each finding sits on specified for two users, three or more users, and two or more ids? [Clarity, Spec §FR-008, §FR-009, §FR-010a]
- [x] CHK009 Is it clear when actors, services and contexts gain an `annotations` key, and that `id:` attributes stay attributes? [Clarity, Spec §FR-003, §FR-004]
- [x] CHK010 Is it clear what counts as "has an id" for `id-coverage`, including blocks and undeclared events? [Clarity, Spec §FR-011, §Assumptions]

## Consistency

- [x] CHK011 Do the Clarifications answers appear without contradiction in FR-010, FR-011, the edge cases and the rule entries? [Consistency, Spec §Clarifications]
- [x] CHK012 Is the profile reach of `id-coverage` (eventmodeling, slicerm, workshop, not core) stated the same way in the user story, the requirement and the catalogue entry? [Consistency, Spec §US4, §FR-011, §FR-012]
- [x] CHK013 Is the effect on `confidence-placement` of read-model starts keeping annotations consistent with spec 042? [Consistency, Spec §Edge Cases]

## Measurability

- [x] CHK014 Can "existing models are unchanged" be checked by a byte comparison against main for named files? [Measurability, Spec §FR-014, §SC-002]
- [x] CHK015 Can each success criterion be checked with an exact count of errors or findings on a named model? [Measurability, Spec §SC-001 to §SC-004]

## Scope

- [x] CHK016 Are the out-of-scope items (ids as references, generated ids, box ids, checking annotations on actors, services and contexts) and the merge-order contract with #155 stated explicitly? [Scope, Spec §Assumptions, §Edge Cases, §Overlap]
