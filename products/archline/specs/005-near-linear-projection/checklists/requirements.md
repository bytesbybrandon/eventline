# Requirements Checklist: Keep projection near-linear

**Created**: 2026-12-22
**Feature**: [spec.md](../spec.md)

- [ ] CHK001 Is "near-linear" stated as a number that can be checked, for both project time and edit-loop time, in both topologies? [Measurability, Spec §SC-001]
- [ ] CHK002 Is the timing method (machine, session, runs, median) fixed tightly enough that a 3% margin in microservices is not lost to noise? [Measurability, Spec §SC-001, Plan Q5]
- [ ] CHK003 Does a deterministic check stand in for timings in `npm test`, does it count `includes` and `indexOf` as well as callbacks, and is it shown failing before the fix? [Consistency, Spec §FR-005, §SC-002]
- [ ] CHK004 Does "unchanged" cover node and edge order and every view field, not only what `normalizeView` records, while leaving out only the generated timeline ids and times? [Completeness, Spec §US2, §FR-004]
- [ ] CHK005 Is it unambiguous which files may change `g.nodes` and `g.edges`, and which write forms the check forbids? [Clarity, Spec §FR-003]
- [ ] CHK006 Are the edge cases that depend on array order (first edge wins, merge on repeated node id, drop then re-add, `one` by order) each covered by the pin? [Coverage, Spec §Edge Cases]
- [ ] CHK007 Is every hot spot the plan names backed by the profile, and are the parts the profile clears (`ownership`, `decide`, `evolve`, import) stated as out of scope? [Consistency, Plan §Profile, Spec §Assumptions]
- [ ] CHK008 Is it clear which functions need budget blocks and where their CC and coverage numbers come from? [Clarity, Spec §FR-007, Plan Q3]
