# Requirements Checklist: the project store (lane C1)

**Purpose**: Test whether the requirements lane C1 builds are complete, clear and consistent before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the shape of every field of `project` specified, including which are optional and what an empty timeline looks like? [Completeness, Spec §Key Entities, §FR-002] (Reviewer: the record in §Key Entities is an example only, so the starting `rev`, whether `positions` and `timeline` may be absent, and the timeline entry shape beyond "archline's entries" are unstated.)
- [ ] CHK002 Is it specified what "the parts this tab changed" means for each part, so a write can merge them? [Completeness, Spec §FR-006, §FR-024] (Reviewer: §FR-006 and §Key Entities name the parts but give no rule for what "changed" means for positions (per box against a base?), the timeline (appended entries?), `drawn`, the `on` flag or `name`.)
- [ ] CHK003 Are the conditions that end a burst listed completely, including a change that arrives from another tab? [Completeness, Spec §FR-019, §FR-023] (Reviewer: §FR-019 does not say whether a change from another tab, an undo, switching project or closing the tab ends a burst, and §FR-023 only clears the undo list.)
- [ ] CHK004 Is the payload of `#share=` specified field by field, and is its encoding named? [Completeness, Spec §FR-028] (Reviewer: §FR-028 lists what the payload holds but gives no field names, shape or encoding for `#share=`.)
- [ ] CHK005 Is "an untouched baseline" defined well enough to decide when archline's document is not offered? [Completeness, Spec §FR-038] (Reviewer: archline's app saves its baseline on first open, so `archline.document` exists for every visitor, yet §FR-038 never says what "untouched" compares against or what the fingerprint in `productline.v1.meta` is computed from.)
- [ ] CHK006 Is the content of the project file specified, and how it differs from a share link? [Completeness, Spec §FR-033, §FR-028] (Reviewer: §FR-033 says only "everything in one JSON file", with no shape, no word on `id` and `rev`, and no rule for whether opening it creates a project or replaces one.)

## Clarity

- [ ] CHK007 Is "can be drawn" in FR-004 defined as a check the store can run without the app? [Clarity, Spec §FR-004] (Reviewer: §FR-004 never says which check "can be drawn" is (eventline parse, `importEventlineDsl`, or `decodeDocument` with the current `.arch` text), nor whether it applies to a project with no aspect on, which §FR-002 says has no `project` field.)
- [ ] CHK008 Is the gate for `.arch` text stated precisely enough that `decodeDocument` alone can never decide it? [Clarity, Spec §How archline's engine is used, §FR-036] (Reviewer: the §How row says the gate runs first while §FR-036 says `decodeDocument` runs and then the gate, and neither says which draft feeds `archReferences` when `drawn` is in use.)
- [ ] CHK009 Is it clear which store results a conflict returns, and what "keeping this tab's version saves the other as a new project" writes? [Clarity, Spec §FR-025] (Reviewer: §FR-025 names no store result for a conflict and does not say whether the new project for the other version carries only its text, as eventline's `keepMine` does, or its aspects too.)
- [ ] CHK010 Is "the same" in FR-030 and FR-040 defined, such as equal text or equal parts? [Clarity, Spec §FR-030, §FR-040] (Reviewer: "the same" in §FR-030 and "equals" in §FR-040 are not defined, for example whether line endings are normalised (archline keeps `source.text` as written, eventline turns `\r\n` into `\n`).)

## Consistency

- [x] CHK011 Do FR-016 and User Story 3 scenario 6 agree on what happens to a document that opens in archline but fails the gate? [Consistency, Spec §Clarifications]
- [ ] CHK012 Do FR-005 and FR-026 agree on whether positions have a revision of their own? [Consistency, Spec §FR-005, §FR-026, §Key Entities] (Reviewer: §FR-005 and §FR-026 agree that positions have no revision, but §Decisions D3 says each part has its own revision and §Key Entities says "revision or rule" without naming the rule.)
- [ ] CHK013 Do the lane C1 table and SC-008 agree on which scenarios get a test in this lane? [Consistency, Spec §Clarifications, §SC-008] (Reviewer: the lane C1 table lists requirements, not scenarios, so it does not say which acceptance scenarios and edge cases from §SC-008 get a test in this lane.)

## Coverage

- [ ] CHK014 Does every row of the paper test map to a requirement the store implements? [Coverage, Spec §Paper test] (Reviewer: the rows "Duplicate it in eventline's app" and "Add that `@id` later" describe eventline and archline behaviour with no store requirement behind them.)
- [ ] CHK015 Are the edge cases about storage (full, deleted in another tab, newer version, damaged field) each tied to a store result? [Coverage, Spec §Edge Cases] (Reviewer: §Edge Cases describe storage full, deleted elsewhere, newer version and damaged field in words only, with no store result named for any, and "newer" has no test such as `project.v` above 1.)
