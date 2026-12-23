# Review: spec 009

Independent agent reviewer (general-purpose), approval delegated by the owner.
Each round verified claims against archline (`origin/main`), the Dyad workbench at `e073b39`, npm and the GitHub issues.

## Round 1: DEFECTS (12)

1. Blocker: the reference was recorded on fixtures that phase 1 rewrites, so SC-002 could not hold. Fixed: phase 0 adds `test/fixtures/1.28/` and records on it; phase 1 replaces the old fixtures with the same files.
2. Major: phase 0 changed today's harness and broke `golden.test.js`. Fixed: a separate Dyad harness (`dyad-scenarios.js`, `dyad-api.js`, `dyad-normalize.js`) until phase 2 step 9.
3. Major: B1 and B2 listed differences Dyad does not have (`usesBus`, `addOutboxRelay`). Fixed: B1 is the bus added for event-sourced split topologies; B2 is event stores publishing directly.
4. Major: the ratio target "under 5" is superseded by PR #256 (1.1 times model growth). Fixed in SC-006, plan and carry-over.
5. Major: "node --test passes after every step of phase 2" was not feasible. Fixed: tests the copy breaks are `todo` with the step that restores them; the last commit is green.
6. Minor: the normalizer used `encodeDocument`, which Dyad lacks. Fixed: facts read from the state's fields.
7. Minor: stale carry-over states. Fixed: refreshed on 2026-12-23.
8. Minor: commit and e2e file counts. Fixed: 40 commits (13 to the engine), 29 spec files.
9. Minor: principle II wording in phase 2 named the source while `draft` is still saved. Fixed: "the imported eventline model" in phase 2, narrowed in phase 4 (2.1.0).
10. Minor: "Not included" is in ENGINE-CHANGES, not `docs/archline-extension.md`. Fixed.
11. Minor: plan lines with two sentences. Fixed.
12. Minor: `command-unknown` missing from Appendix A. Fixed.
