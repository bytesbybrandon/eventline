# Requirements Checklist: frontline engine and CLI, first slice

**Purpose**: Test whether the requirements for the first frontline slice are complete, clear and consistent with the locked contract before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does every element contract 1.5 draws for InvoicesPage (part, inputs, button, refused state, succeeded state, gap) appear in an acceptance scenario? [Completeness, Spec §US1]
- [x] CHK002 Are both suggested screens of 1.5 specified with their fields, command, planned tag, key, refusal and gaps? [Completeness, Spec §US1]
- [x] CHK003 Are all five coverage items of 1.5, in order, with their lines and empty texts, required? [Completeness, Spec §US2, §FR-006]
- [x] CHK004 Are demo 6.2 steps 3 and 4 (check 5 on a stale code, check 3 on the new code) required, as section 7 step 5 includes them? [Completeness, Spec §US3]
- [x] CHK005 Are the files this feature must not change listed? [Completeness, Spec §FR-011]

## Clarity

- [ ] CHK006 Is it unambiguous which elements the suggestion rule applies to (no ui trigger) and that keys match by exact name? [Clarity, Spec §FR-004, §US1-5] (Reviewer: FR-004 omits rule 1.2's "started by an actor" and `@projection` conditions, and its "only for elements with no ui trigger" makes an endpoint, cli or agent command eligible for a suggested screen, which the Edge Cases entry contradicts (§FR-004, §Edge Cases).)
- [ ] CHK007 Is "self-contained HTML" defined so a reviewer can check it (nothing fetched)? [Clarity, Spec §FR-007] (Reviewer: FR-007 forbids only fetched script and style, so fonts, images and external links are not covered, and no check is named (such as no external URL in any src, href or url()) (§FR-007).)
- [ ] CHK008 Is when a read model gets the loading and not-found conventions, versus a plain field list, stated? [Clarity, Spec §FR-005] (Reviewer: FR-005 does not say the loading convention goes on every read model block, field lists included, or that not-found applies only to `returns=one`, and contract 1.1 and wireframe C disagree on loading for billing's field lists (§FR-005).)
- [ ] CHK009 Is the syntax of `@front.message` and `@front.empty` stated, with what happens to a malformed value? [Clarity, Spec §FR-003, §Edge Cases] (Reviewer: The `@front.empty` value syntax is not stated, the separator between several `CODE="text"` pairs is not stated, and a malformed `@front.empty` has no stated outcome (§FR-003, §Edge Cases).)

## Consistency

- [x] CHK010 Does the spec keep the engine free of file access and take `parse` and `check` as dependencies, as contract 2.2 says? [Consistency, Spec §FR-002]
- [x] CHK011 Is the `.front` sidecar deferral consistent with contract decision 2 and section 2.3? [Consistency, Spec §Clarifications, §Assumptions]
- [ ] CHK012 Do the twitter-ui requirements stay within the verification scope agreed in Clarifications? [Consistency, Spec §US4] (Reviewer: US4's opening sentence promises all parts, fields, buttons and states of HomeScreen, TweetScreen and ProfileScreen, which is the 1.4 acceptance the Clarifications defer (§US4, §Clarifications).)

## Acceptance Criteria Quality

- [ ] CHK013 Is each success criterion checkable by a named command or test? [Measurability, Spec §SC-001 to §SC-005] (Reviewer: SC-002's screenshot comparison and SC-003's demo are manual, with no named command or test, and SC-005 does not say "stated screen list" means the distinct ui trigger names `triggers` prints (§SC-002, §SC-003, §SC-005).)
- [x] CHK014 Is determinism of the output measurable (byte-identical HTML for the same input)? [Measurability, Spec §FR-008]
