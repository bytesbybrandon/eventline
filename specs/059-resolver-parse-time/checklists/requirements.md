# Requirements Checklist: resolver parse time

**Purpose**: Test whether the requirements for #208 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the baseline the 5% is measured against named exactly, with the reason it stands for 1.25.0? [Completeness, Spec §Input, §Assumptions]
- [x] CHK002 Is the parse-only microbench specified well enough to repeat: model, arms, alternation, statistic and spread? [Completeness, Spec §FR-005, §SC-001]
- [ ] CHK003 Are all readers of `matches` and `lost` that the new meaning affects named? [Completeness, Spec §FR-004] (Reviewer: FR-004 says "every in-repo reader" but names none; the readers are lib/flows.js pairs, lib/rules/flows.js flowIssues, lib/rules/core.js factIssues, placementIssues, policyIssues and awaitIssues, and lib/model.js refBox, and three of them read `matches[0]` or `matches.length > 1` on a resolved reference and must change.)
- [ ] CHK004 Is what happens to the recorded #207 parse exception specified, including where its new figures are written? [Completeness, Spec §FR-007] (Reviewer: FR-007 does not say where the record lives; no file in the repository records the #207 exception (it is only in PR #207's body), and the `parse` row of PERFORMANCE-STANDARDS.md still carries 2026-12-14 figures.)
- [ ] CHK005 Are the budget blocks that must change named? [Completeness, Spec §FR-006] (Reviewer: FR-006 names find, resolve and repeats but not indexOf, nor the new P0 helpers the prototype adds to lib/scopes.js (add, pick), and the repeats block's "one Map per kind" complexity line stops being true.)

## Clarity

- [ ] CHK006 Is "the index" defined so that the prototype's index changes can be checked against code (its shape, where it lives, who reads it)? [Clarity, Spec §Key Entities] (Reviewer: Key Entities says the index is "unchanged in shape", but the prototype changes each index value from Map(scope -> entry) to one entry or an array of entries and adds a hidden `model.repeated`; neither the new shape nor its readers (Model.box via boxOf, stepNames in lib/flows.js, deps via find, repeats) are stated.)
- [ ] CHK007 Is "run-to-run noise" in US1 scenario 3 bounded, or replaced by the paired microbench for the decision? [Clarity, Spec §US1] (Reviewer: US1 scenario 3 leaves "run-to-run noise" unbounded, while SC-001 decides by the paired microbench; the scenario should defer to SC-001 or give a bound.)
- [ ] CHK008 Is it clear that `lost` becomes absent rather than `null` on a reference that names no missing context, and that this is the only shape change visible through the read-only view? [Clarity, Spec §FR-004] (Reviewer: FR-004 makes `lost` absent clearly, but it is not the only change visible through the read-only view: the `matches` meaning, the index value shape on `model.scopes` and the new hidden `model.repeated` are visible too, and FR-004 names only two.)

## Consistency

- [x] CHK009 Do FR-004's statements about `matches` agree with the data model of spec 056 and with FR-004a of spec 056? [Consistency]
- [x] CHK010 Does FR-005 keep exactly the error selection of main (earliest line, then order) for several repeats and clashes? [Consistency, Spec §US2]
- [x] CHK011 Do SC-002's allocation figure and the Input's measured figures agree? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK012 Is SC-001 decidable from stated measurements, and is its +2% noise bound justified by the measured spread? [Measurability] (Reviewer: SC-001 bounds the branch against main, but the Input reports only ratios against the baseline (+11.2% against +10.3%, about +0.8 points apart), and the quartile spreads of 4 to 6 points do not justify calling +2% the bench's noise; FR-001's "no slower than main" also contradicts the +2% tolerance.)
- [ ] CHK013 Is SC-003's "byte-identical" checkable with existing tests, or does it need a named comparison? [Measurability] (Reviewer: No existing test compares `parse -f json` of every repository model against main; SC-003 needs a named comparison (which models, which command, against which main commit).)

## Scenario and Edge Case Coverage

- [ ] CHK014 Do the edge cases cover a command known only through a policy rule in several scopes, and a name defined twice in one scope and once in another? [Coverage, Spec §Edge Cases] (Reviewer: Edge Cases list a name in one scope, in two scopes and twice in one scope separately, but not a name defined twice in one scope and once in another, the case where the prototype's array entry, repeat list and Context.Name box interact.)
- [x] CHK015 Is the folder form of the repeat error (file and line of the first definition) covered? [Coverage, Spec §US2]
- [x] CHK016 Is the 10x (P0 size, 26 kB) case measured as well as 50x? [Coverage, Spec §FR-005]
