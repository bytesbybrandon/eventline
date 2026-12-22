# Requirements Checklist: loose ends on the board

**Purpose**: Test whether the requirements for #212 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is every way an event becomes live listed, and every way it does not (refusing branch, never-running always edge, `on [...]` check, declaration, scenario step, annotation)? [Completeness, Spec §FR-001, §Edge Cases]
- [x] CHK002 Are all the conditions that keep a read model drawn with loose ends hidden stated together (read, `@trigger`, live source)? [Completeness, Spec §FR-001, §FR-002]
- [x] CHK003 Is the treatment of declared workers no policy runs stated as unchanged? [Completeness, Spec §FR-003]
- [x] CHK004 Are both pages that carry the toggle named, with the exact new label? [Completeness, Spec §FR-007]
- [ ] CHK005 Are every doc, comment and budget block that names unused elements listed for change? [Completeness, Spec §FR-008] (Reviewer: FR-008 omits `PERFORMANCE-STANDARDS.md` (the board row's "with unused read models hidden"), the comment at the top of `test/board-crossings.test.js` and the test title "hiding unused elements hides an unused declared worker" in `test/workers.test.js`.)
- [x] CHK006 Are the changed tests listed with the reason each changes? [Completeness, Spec §FR-011]

## Clarity

- [x] CHK007 Is "live event" defined precisely enough to implement without reading the issue, including the meaning of `Model.recordedEvents`? [Clarity, Spec §FR-001, §Key Entities]
- [x] CHK008 Is it clear how a read model box with several read models behind one id is judged? [Clarity, Spec §FR-004]
- [x] CHK009 Is it clear which names stay (option, element id, storage key) and what a remembered setting does after the change? [Clarity, Spec §FR-007, §Clarifications Q4]

## Consistency

- [ ] CHK010 Do the title, the user stories and the requirements use one meaning for "recorded" and "live", consistent with Q1 and Q2? [Consistency] (Reviewer: the title and the US2 lead sentence say a read model is kept by recorded events and a loose end is fed only by events nothing records, which contradicts Q2 where an unrecorded event that starts a policy keeps it drawn; FR-001 and Key Entities say live.)
- [x] CHK011 Do the example lists in the introduction and SC-001 agree with FR-001 and FR-002 under the Q2 answer? [Consistency, Spec §SC-001]
- [x] CHK012 Is FR-005 (CLI and `showUnused: true` unchanged) consistent with the assumption that no golden changes? [Consistency, Spec §FR-005, §Assumptions]

## Acceptance Criteria Quality

- [x] CHK013 Does each clarification (Q1, Q2) have an acceptance scenario that tells the two answers apart? [Measurability, Spec §US1, §US2]
- [ ] CHK014 Are the performance requirements measurable for a function the existing bench does not exercise? [Measurability, Spec §FR-009] (Reviewer: FR-009 does not say which call the micro-benchmark times, or that each run must parse a fresh model to get past the board cache in `buildBoard`, so a cached run would time nothing.)
- [ ] CHK015 Are the bundle budgets stated as numbers with how to measure them? [Measurability, Spec §FR-010, §SC-003] (Reviewer: FR-010 and SC-003 give the numbers but not how to measure them, such as `zlib.gzipSync` as `test/site.test.js` does, after `node scripts/build-site.js`.)
