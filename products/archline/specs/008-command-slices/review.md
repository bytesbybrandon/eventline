# Independent review: spec 008

The owner delegated spec approval to an independent reviewer: a general-purpose agent given the spec folder, the constitution and the worktree, asked to check the checklist and the spec against the code.
The review ran the allowed maximum of three rounds.

## Round 1, 2026-12-22: DEFECTS

1. The spec named two existing decision helpers, but `decideEdit` is a third.
   Fixed in the intro and the Slices section.
2. The Status said Ready before any verdict.
   Fixed: In review until the review ends.
3. Whole-result checks of `requirement-params-invalid` would pin messages that `requirements.js` owns and #244 edits in parallel.
   Fixed in US1 AC2: those are compared by kind, code and details.
4. Comparisons against `origin/main` could absorb parallel merges.
   Fixed: FR-005, FR-011, SC-002 and SC-003 use the merge base.
5. Two moved tests do not call the slice directly.
   Fixed: US1 AC1 names them as integration tests kept in their command's file.

The reviewer found CHK001 to CHK009 met.
It verified the CC numbers with ESLint 9.39.5, the export list, the GroupServices rejection order, the layer and cycle reasoning and the 350 test count.

## Round 2, 2026-12-22: DEFECTS

1. FR-006 had no home for `any other command: command-unknown`, which has no slice.
   Fixed: it moves to `test/decider.test.js` with the dispatcher tests.
2. T009 still named `332f596` instead of the merge base.
   Fixed to match SC-003; T001 names the merge base with `332f596` as today's value.
3. The checklist items were left unticked.
   Fixed: CHK001 to CHK009 ticked.

The reviewer confirmed the round 1 fixes and rechecked the facts against the code.

## Round 3, 2026-12-22: DEFECTS, style only

1. This file held two sentences on some lines, against the constitution's one sentence per line.
   Fixed: each sentence is on its own line.

The reviewer confirmed every round 1 and round 2 fix and found every substantive claim true against the code: the CC numbers, exports, importers, `servicesOf` users, rejection order, layer and cycle reasoning, the `Map` reasoning, the edge cases, the 350 test count and CHK001 to CHK009.

## Verdict

No substantive defect remained after round 3; its one defect was formatting in this file, fixed above.
A fourth round was not run because of the three-round limit, so the record ends without a literal PASS.
