# Requirements Checklist: board crossings

**Purpose**: Test whether the requirements for #102 are complete, clear and consistent before planning.
**Created**: 2026-12-15
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is it specified, for every edge kind (`triggers`, `tree`, `emits`, `projects`, `reads`, `invokes`, `decides`), how its route runs or that it keeps today's shape? [Completeness, Spec §FR-003, §Edge Cases]
- [ ] CHK002 Is every kind of arrow label named (guard, trigger, decides, read freshness, `not in append`) as covered by the label rule? [Completeness, Spec §FR-002, §Clarifications] (Reviewer: the list in §FR-002 and §Clarifications names guard, trigger, decides and read labels but not the argument labels on `invokes` and `emits` arrows, such as `orderId`, nor `may be empty`; `not in append` is covered only as part of the decides label.)
- [ ] CHK003 Is it specified which side of a box an arrow leaves and enters by, for targets above, below, left of and right of the source? [Completeness, Spec §FR-003] (Reviewer: §FR-003 says only "from a side", without saying whether that means left or right only, or which side for a target in another lane, the same column or the same row.)
- [x] CHK004 Is the full set of models the test draws named, with the rule sets and `showUnused` values? [Completeness, Spec §FR-005]
- [ ] CHK005 Is the geometry the test reads (box outline, arrow path, label box) defined, and is the function that returns it named as one `renderBoard` uses? [Completeness, Spec §FR-005, §Key Entities] (Reviewer: §FR-005 and §Key Entities do not name the function, and "computed text width" in §FR-002 has no source because `renderBoard` computes no width for 10 px sans labels and the 3 px text halo is not counted.)
- [ ] CHK006 Are the docs, site image and performance records that must change each named? [Completeness, Spec §FR-008, §FR-009, §FR-010] (Reviewer: §FR-010 makes the `docs-steward` run a MUST, which contradicts the owner's standing deferral of that refresh to #97, as in 017 T013, and §Clarifications records no change to it.)

## Clarity

- [x] CHK007 Is "crosses a box" defined precisely enough to test, including the 2 px tolerance and which rectangle of a command (outline, not shadow) counts? [Clarity, Spec §FR-001, §Edge Cases]
- [ ] CHK008 Is "just above a horizontal run" defined precisely enough to test, including which run a label takes when its arrow has several? [Clarity, Spec §FR-002] (Reviewer: §FR-002 gives no distance for "just above" and does not say which horizontal run takes the label when an arrow has several.)
- [ ] CHK009 Is the track spacing in a gap, and when a gap grows, stated as numbers or a rule a test can check? [Clarity, Spec §FR-003, §FR-004] (Reviewer: §FR-003 says only "a few px" between tracks, and §FR-004 gives no rule for how much a gap grows.)
- [ ] CHK010 Is "arrows leaving the same box may share their first run" bounded, so it is clear where shared runs must part? [Clarity, Spec §FR-003, §Clarifications] (Reviewer: §FR-003 does not say where a shared first run ends, such as at the first bend or the gap next to the source.)

## Consistency

- [x] CHK011 Do "box placement is unchanged" (FR-003, FR-006) and "goldens MUST NOT change" (FR-007) agree with the goldens holding only `buildBoard` output? [Consistency, Spec §FR-003, §FR-006, §FR-007]
- [x] CHK012 Is "arrows may cross other arrows" (Out of scope) consistent with "each arrow on its own track" (FR-003)? [Consistency, Spec §FR-003, §Out of scope]
- [ ] CHK013 Do the measured numbers in §Measurement on main match the baselines in §SC-001 to §SC-003? [Consistency, Spec §Success Criteria] (Reviewer: §SC-002 says 61 under each other rule set and §Measurement says workshop has 61, but the table gives 60, which is what makes 232; the 52, 60 and 232 also include the issue's model, which §SC-002 does not name.)

## Coverage and edge cases

- [x] CHK014 Are repeats, implied read models, same-row neighbours and a read model's elbow that starts inside its own source box covered? [Coverage, Spec §Edge Cases]
- [x] CHK015 Is the P0 budget, with a bench before and after and a new function rather than a larger `renderBoard`, required? [Coverage, Spec §FR-008, §SC-005]
