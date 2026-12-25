# Review: spec 012

Independent agent reviewer (general-purpose), approval delegated by the owner.
Each round verified the spec against the code at `2c9b8e4` and the worktree.

## Round 1: DEFECTS (5 major, 6 minor)

1. Major: zone copies kept plain `addNode`, so they would carry no count.
   Fixed: D3 makes them scaled nodes of one copy; `addZones` and `copyReadModel` use `addScaled`.
2. Major: a read replica's count under bursts was undecided.
   Fixed: D11, replicas sized for the peak without a range, with a burst test.
3. Major: FR-008 missed `tenancy.spec.ts`.
   Fixed: added to FR-008 and T008.
4. Major: two absence checks (`/Replicas|Cache/` in `operation-load.spec.ts`, `/Queue|Replicas|Cache/` in the ported Dyad test) would pass vacuously after the rename.
   Fixed: both read `/Replica/`, named in FR-007 and FR-008.
5. Major: User Story 3.2 could not be tested, and PartsList says "n copies" only for parts no demand added.
   Fixed: the story names the `site.spec.ts` demands, and D9 is narrowed.
6. Minor: `Figure.tsx` also reads `stackCopies`.
   Fixed: listed in FR-006, and FR-009 covers the docs scenes.
7. Minor: both `data.js` replica forms show `×1`, not only the `store` form.
   Fixed: What exists today says so and names the per-API edges of `failure.js` and the tenant catalog.
8. Minor: the Appendix and FR-007 were not checkable as written.
   Fixed: R1 lists its seven scenarios, items are appended to existing `DIFFERENCES` keys, R5 covers `projection-pin.json`, and SC-002 asks for the per-scenario diff in the PR.
9. Minor: dedicated replicas had no concrete case.
   Fixed: User Story 2.4 gives `Dedicated TweetFeed Event Store ×2` and `Dedicated TweetFeed DB Replica ×4`, with a test.
10. Minor: the plan's Design table missed files whose comments or edges change.
    Fixed: `availability.js`, `compute.js`, `graph.js`, `failure.js` and `tenancy.js` listed.
11. Minor: User Stories 1.3 and 1.4 were vague.
    Fixed: concrete labels and counts.

## Round 2: DEFECTS (1 major, 5 minor)

The recordings were checked to change in exactly the 14 scenarios with new items, and the round 1 fixes were verified.

1. Major: D5 (the fan-out's range under a burst) had no scenario and no test.
   Fixed: User Story 2.6 and an assertion of `UserTimeline Fan-out ×10–20`.
2. Minor: the `applyAvailability` budget block still named edge copies.
   Fixed: `O(N + E + z)`.
3. Minor: stale measured values on `addDedicated` and `copyReadModel`.
   Fixed: re-measured with `measure --all`.
4. Minor: `addScaled` overwrote the count of an id already there.
   Fixed: it returns early, so the first copy keeps its count for every caller, and `copyReadModel` lost its own guard.
5. Minor: D11 was ambiguous.
   Fixed: reworded with c, the read nodes the peak needs.
6. Minor: tasks were unticked.
   Fixed.

## Round 3: PASS (6 minor)

The engine, the recordings (14 scenarios, items appended only), the absence of old label reads in `src`, `app/src`, `app/e2e` and `test/dyad`, and the pixel claim were verified.

1. Minor: the summary named items R1 to R4.
   Fixed: R1 to R5.
2. Minor: FR-010 said D1 to D10.
   Fixed: D1 to D11.
3. Minor: the plan's risk still expected workspace pixel changes.
   Fixed: no pixel scene sets a target or zones.
4. Minor: the plan and T009 still listed app docs pages.
   Fixed: they stay (FR-010).
5. Minor: R2 left out timeline labels.
   Fixed.
6. Minor: the status still said draft.
   Fixed: accepted.

## Process note

Implementation overlapped rounds 1 and 2: the engine change and `test/replicas.test.js` were written while round 1 ran, and rounds 2 and 3 reviewed the committed code as well as the spec.

## Verdict

PASS in round 3, within the three-round limit; the minor items were fixed after it.
