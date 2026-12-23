# Independent review: spec 008

The owner delegated spec approval to an independent reviewer (a general-purpose agent given only the spec folder, the constitution and the worktree).

## Round 1, 2026-12-22: DEFECTS

1. The spec named two existing decision helpers; `decideEdit` is a third. Fixed in the intro and the Slices section.
2. The Status said Ready before any verdict. Fixed: In review until a PASS is recorded.
3. Whole-result checks of `requirement-params-invalid` would pin messages that `requirements.js` owns and #244 edits in parallel. Fixed in US1 AC2: those are compared by kind, code and details.
4. Comparisons against `origin/main` could absorb parallel merges. Fixed: FR-005, FR-011, SC-002 and SC-003 use the merge base.
5. Two moved tests do not call the slice directly. Fixed: US1 AC1 names them as integration tests kept in their command's file.

The reviewer found CHK001 to CHK009 met, the CC numbers with ESLint 9.39.5, the export list, the GroupServices rejection order, the layer and cycle reasoning and the 350 test count.

## Round 2, 2026-12-22: DEFECTS

1. FR-006 had no home for `any other command: command-unknown`, which has no slice. Fixed: it moves to `test/decider.test.js` with the dispatcher tests.
2. T009 still named `332f596` instead of the merge base. Fixed to match SC-003; T001 names the merge base with `332f596` as today's value.
3. The checklist items were left unticked. Fixed: CHK001 to CHK009 ticked.

The reviewer confirmed the round 1 fixes and rechecked the CC numbers, exports, `servicesOf` users, rejection order, test count, layer, cycle and `Map` reasoning against the code.
