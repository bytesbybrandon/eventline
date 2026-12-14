# Requirements Checklist: lagging-guard

**Purpose**: Test whether the requirements for #89 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are all conditions for the warning to fire stated together in one requirement? [Completeness, Spec §FR-001] (Reviewer: FR-001 leaves out the `default` and `always` exclusions (only in Edge Cases), does not say whether policies with `from [...]` are in scope, and its "no guard" condition contradicts Key Entities.)
- [x] CHK002 Is the content of the finding (names and suggestions) fully specified? [Completeness, Spec §FR-003]
- [x] CHK003 Are the catalogue entry, the regenerated rules page and the language reference text all required? [Completeness, Spec §FR-006]
- [ ] CHK004 Is the change to the shipped example and everything that shows it required? [Completeness, Spec §FR-007] (Reviewer: FR-007 covers the duplicate and "already captured" guards but not the fallback command's `dedup.unavailable` guard on an `@eventual` read, which still fires and breaks SC-001.)

## Clarity

- [ ] CHK005 Is "a guard uses a read" defined precisely, including aliases, names and whole-word matching? [Clarity, Spec §FR-002, §Edge Cases] (Reviewer: FR-002 counts the alias as a whole word while Edge Cases require the alias followed by `.`, and "whole word" is undefined for hyphenated names.)
- [ ] CHK006 Is "names an event read in on [...]" defined precisely? [Clarity, Spec §Assumptions] (Reviewer: Assumptions do not say whether a hyphen ends a word, so `request` could match inside `request-logged`, and a bare `count` with no event name is not addressed.)
- [ ] CHK007 Is the line the warning is reported on specified? [Gap] (Reviewer: No section says which line the finding is reported on (command line or first using guard line).)

## Consistency

- [ ] CHK008 Do the reference-data rules in US2 agree with FR-001's conditions? [Consistency, Spec §US2, §FR-001] (Reviewer: FR-001 quiets a read when any using guard names an event, but Key Entities call it reference data only when every using guard does.)
- [x] CHK009 Does the freshness suppression in FR-005 agree with US3 and the edge cases? [Consistency]
- [x] CHK010 Is the treatment of `@fresh` and `@eventual` consistent between US1 and FR-001? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK011 Is SC-001 measurable with named models? [Measurability, Spec §SC-001] (Reviewer: Only the username model is given (US1); the dedup model and the test file that holds both are not named in SC-001.)
- [x] CHK012 Is SC-004 tied to a named performance budget? [Measurability, Spec §SC-004]

## Scenario and Edge Case Coverage

- [ ] CHK013 Are guards that use several reads, and reads used by several guards, covered? [Coverage, Spec §Edge Cases] (Reviewer: Edge Cases cover several guards using one read but not one guard using several reads.)
- [x] CHK014 Are `default` branches and `always` edges excluded explicitly? [Coverage, Spec §Edge Cases]

## Dependencies and Assumptions

- [ ] CHK015 Is the choice of the core rule set, and its effect on existing models, stated? [Assumption] (Reviewer: Assumptions state the core choice but not its effect on existing user models that gain a new warning, for example under strict CI runs.)
- [x] CHK016 Is the reliance on `@accept` behaving as for other rules stated? [Dependency, Spec §FR-004]
