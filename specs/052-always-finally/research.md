# Research: always works like finally

## R1: When can a block's always events be recorded

- **Decision**: when some branch of the block does not refuse, or when the block has no default branch.
- **Rationale**: a non-refusing branch records them beside its own events; with no default, the no-match case records them too; with a default, every request runs some branch, so only refusing branches remain. The check is static and never reads a guard, matching `Model.recordedEvents` today.
- **Alternatives considered**: reading guards to prove coverage (`x` and `!x`), rejected because eventline never evaluates guards.

## R2: Where the no-match response comes from

- **Decision**: `Model.noMatchResponse(cmd)` calls `Model.responseOf(cmd, { emits: [], reject: null })` when the block has an `always` edge and no default, else returns null.
- **Rationale**: `responseOf` already looks in the branch's list, then in the `always` list, and adds `@position` when something is recorded; an empty branch gives exactly the `always` response. The public `responseOf` signature does not change.
- **Alternatives considered**: a second argument to `responseOf`, rejected because it is exported API.

## R3: always-repeated granularity

- **Decision**: one finding per branch and event name, on the branch's line, in `branchIssues` after `missing-default`.
- **Rationale**: the issue asks the message to name the event and the branch; a branch that lists the event twice gets one finding.
- **Alternatives considered**: one finding per command, rejected because the fix is per branch.

## R4: missing-default per caller

- **Decision**: a block with an `always` edge never gets `missing-default`; any other block keeps the per-caller `withDefault` check.
- **Rationale**: keeps #62 unchanged for blocks without `always`, and decides the exemption from the block's own write.

## R5: Catalogue test against 1.22

- **Decision**: `test/open-catalogue.test.js` leaves `always-repeated` out of the 1.22 comparison and asserts its shape on its own; for `missing-default`, `no-events`, `unknown-return` and `unknown-await` it compares every field except `why` and `fix`.
- **Rationale**: the fixture pins the released catalogue and stays unchanged; the reworded entries keep their identity.

## R6: Version

- **Decision**: no bump here; the PR body carries a minor release note.
