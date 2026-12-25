# Review: spec 011

Independent agent reviewer (general-purpose), approval delegated by the owner.
Each round verified the spec against the code on the branch base and the worktree.

## Round 1: DEFECTS (1 major, 4 minor)

1. Major: FR-002 and the plan's seam list missed `workflowsIn` in `modules/flow.js` and the tenancy shard check in `modules/data.js`, which compare keys from names with service keys; FR-003 did not say checks read `ids` from their context.
   Fixed: both seams added to FR-002, the plan and T005; FR-003 says checks read `ids` from their context and requires a findings-equivalence test.
2. Minor: the verification commit was the old standalone repository's.
   Fixed: the productline `origin/main` hash.
3. Minor: K1 said the view was unchanged, but node ids in the timeline change too.
   Fixed: K1 lists the draft key and the node ids scoped under `TweetFeed`.
4. Minor: D3 said names ignore case while the id helpers match exactly.
   Fixed: D3 states which lookups ignore case and why, and a mixed-case test pins it.
5. Minor: two plan lines held two sentences.
   Fixed: split.

## Round 2: DEFECTS (1 major, 2 minor)

All five round 1 fixes were verified against the worktree, and the seam list was found complete.

1. Major: one `@id` written on two elements of different names merged them into one node, silently dropping a service.
   Fixed: D9 and FR-012; such an id keys none of them and is left out of the draft's `ids`, read models included, with a test.
2. Minor: FR-007 and T006 left out `projection-pin.json` and the ported Dyad test that the change alters.
   Fixed: both listed under FR-007, plan step 5 and T006.
3. Minor: two plan lines still held two sentences.
   Fixed: split.

## Round 3: DEFECTS (1 blocking, 3 minor)

The round 2 fixes, the recording diff (key strings only), the seam list and the docs style were verified.

1. Blocking: D9 compared names only, so one `@id` on read models of one name in two contexts still merged them into one node.
   Fixed: an element is its kind, context and name, as eventline's `duplicate-id` counts them; a test with `same-names.dsl` pins it, and fails without the fix.
2. Minor: the item was `K1` in the spec and plan but `011-K1` in the tests and ADR.
   Fixed: `011-K1` everywhere.
3. Minor: FR-010 said D1 to D8.
   Fixed: D1 to D9.
4. Minor: the plan and User Story 1 said `removeGrouping` and ungrouping take the service's key.
   Fixed: `removeGrouping` matches `og:` keys only; the scenario names ResetServiceScale.

## Verdict

Three rounds were the limit, so no fourth round ran.
Round 3's one blocking defect was fixed and is pinned by a test that fails without the fix; the minor items were wording.
Accepted by the coordinator on that basis; the owner may ask for another independent round.
