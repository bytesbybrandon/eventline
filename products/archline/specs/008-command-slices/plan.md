# Implementation Plan: One slice per command

**Branch**: `refactor/command-slices-237` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

Write the eleven scenario files first, against slice modules that do not exist yet, and commit them failing; then move each command's decision verbatim into its slice and make `decide` a dispatcher.

1. `test/commands/<slice>.test.js`, one per row of the spec's Slices table: Given/When/Then tests that call the slice's decision directly with `meta = { id: 'e1', at: 't' }` and compare whole results (spec US1).
   They take over every test of `test/commands.test.js` and the command tests of `test/decider.test.js` (the requirement tests to `record-requirement.test.js`, the style tests to `change-style.test.js`), and add the acceptances and refusals not covered today, so each command has one accepted case and every refusal code.
   States come from `test/support/new-api.js` and `test/support/scenarios.js`, as `test/commands.test.js` builds them today.
2. `test/decider.test.js` keeps `evolve` and `replay` and gains the dispatcher tests: each command type routes to its slice (spec US2 AC4), and the unknown types give `command-unknown` (US2 AC3).
3. Commit steps 1 and 2: every scenario file and the routing test fail because their modules are missing; the unknown-type test passes as a characterization test (FR-007).
4. A one-off matrix check in the scratchpad: import `decide` from a checkout of `origin/main` and from the branch, run every case of step 1 plus the unknown types, and compare `JSON.stringify` of each result (FR-005).
   It is run once before the move to record the expected output, and again after it.
5. `src/domain/commands/services.js`: `servicesOf`, moved from `decider.js`.
6. The eleven slices, each with its event constant and its decision moved verbatim from the switch case or helper; each gets a budget block (FR-010).
   `group-services.js` splits `decideGroup` (CC 11) into `labelRefusal(state, command, label)` and `servicesRefusal(state, services)`, joined with `??` in the order share, label, taken, too small, unknown, already grouped; the helpers are not exported.
7. `src/domain/decider.js`: import the slices and `servicesOf`, build `DECISIONS` as a `Map`, reduce `decide` to the dispatcher with a budget block, re-export the event constants; `evolve` and every other export stay as they are.
8. Measure: ESLint 9's `complexity` rule through `npx -y eslint@9` with a scratch flat config over `src/domain/decider.js` and `src/domain/commands/`, and `node --test --experimental-test-coverage --test-reporter=lcov` for branch coverage; write the numbers into the budget blocks.
9. Bench three times after the change and compare with the three runs at `332f596` (FR-011).
10. Docs: ADR-0014, the ADR index, the guardrail's Boundaries and the architecture README's Durable boundaries (FR-012).

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (Node 24.16.0 on the owner's machine).
**Dependencies**: none new; ESLint 9 runs through `npx` for measuring only, as eventline's `measure.js` does.
**Testing**: `node --test` in `products/archline` (350 tests at `332f596`), and the root `npm test`.
**Performance**: `decide` is on the P0 edit loop; the dispatcher is one `Map` lookup, O(1), and each decision keeps its cost (O(1), or O(S + G) for grouping and scaling, with S, G = services and groupings).

## Constitution Check

| Principle | Result |
|---|---|
| I Pure Decision Core | holds: the slices are in `src/domain/` and do no I/O; `meta` still arrives inside the command |
| II Facts In, View Derived | unaffected: no stored field changes |
| III Dependencies Point Inward | holds: slices import the domain only and never `decider.js`; `test/dependencies.test.js` passes unedited |
| IV Typed Errors | holds: every rejection is the same `BusinessError` as today |
| V Behavior Pinned by Scenarios | holds: goldens unchanged; each command gets its own Given/When/Then file, rejections included |
| VI eventline States, archline Adds | unaffected |

## Project Structure

```text
src/domain/commands/services.js and the eleven slices of the spec's Slices table (new)
src/domain/decider.js
test/commands/ with the eleven scenario files (new); test/decider.test.js; test/commands.test.js (removed)
docs/adr/0014-one-slice-per-command.md (new), docs/adr/README.md, docs/guardrails/ARCHITECTURE.md, docs/architecture/README.md
specs/008-command-slices/review.md (reviewer verdicts)
```

## Dependencies on other work

- #244 changes `graph.js` and `requirements.js`; `record-requirement.js` imports `REQUIREMENTS` as `decider.js` does today and edits neither.
- #245 owns the measure script and PERFORMANCE-STANDARDS.md's audit table; the numbers here are labelled with how they were measured so #245 can replace them.
- Another PR may add an ADR; this one is ADR-0014 until merge.

## Complexity Tracking

None.
