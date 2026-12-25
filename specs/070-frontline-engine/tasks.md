# Tasks: frontline engine and CLI, the first end-to-end slice

**Input**: `specs/070-frontline-engine/`
**Tests**: in `products/frontline/test/`, required by SC-001 to SC-005; written before the code they test.
**Scope**: the engine, the CLI, CI wiring and the README; no app, site, docs site or Pages change.

## Phase 1: Setup

- [X] T001 Create `products/frontline/` with `package.json` (ESM, private, MIT, `bin`, `exports`, both tarballs pinned as archline pins them, `test`: `node --test`, `measure`: `node ../../scripts/measure.js . --max-cc 12 --max-crap tier`, `measure.paths` `["src","bin"]`, both tiered P1), `LICENSE` copied from archline, and the four fixtures copied from `specs/068-frontline/examples/`
- [X] T002 Run `npm install` at the root of the worktree; check the `package-lock.json` diff adds only frontline, and revert any file mode change; run the root `npm test` once with the empty package

## Phase 2: Foundational

- [X] T003 Tests in `test/front.test.js`: `@front.message` pairs (one, several, `\"`), `@front.empty`, malformed values of both giving one `front` finding and no fact without throwing; the overlay captured by the engine's call equals `view.overlay('front')` from a separate probe extension on the four fixtures and on `test/fixtures/dup.dsl` (a command declared twice, a `@front` annotation on a read model); `src/` imports no `eventline-axi` and no `node:` module
- [X] T004 Implement `frontExtension(capture)` and `FRONT` in `src/front.js`: the two annotations, the five rules with title, why and fix, the first rule's check capturing the overlay and reporting all five ids, the others empty

## Phase 3: User Story 1 - See the screens a model states (P1)

- [X] T005 [US1] Tests in `test/screens.test.js`: billing's stated InvoicesPage (part label, inputs, button, refusal, success gap, accountId gap), its two suggested screens with keys, planned tag, gaps, loading conventions and copy lines, the no-screen list, openInvoice absent from OverdueInvoicesScreen; twitter-ui's stated screens and likeTweet on two screens; twitter-pure's five suggested screens of contract 1.3
- [X] T006 [US1] Implement `src/screens.js` per data-model.md
- [X] T007 [US1] Tests in `test/html.test.js`: every element of contract 1.5 and 1.6 with its citation, citations linking to `#L<n>` anchors that exist, no external URL, `src`, `href` or `url()` other than a `#` fragment, two runs byte-identical (FR-008)
- [X] T008 [US1] Implement `src/html.js`

## Phase 4: User Story 2 - Read the coverage report (P1)

- [X] T009 [US2] Tests in `test/coverage.test.js` and `test/golden/billing.txt`: the five items on billing in order, the `:34` text search skipping comments, the rule findings citing `billing.dsl:33-35`; the printed report equal to the golden from contracts/frontline.md
- [X] T010 [US2] Implement `src/coverage.js`, `src/report.js` and `src/index.js`

## Phase 5: User Story 3 - Write a refusal message and see it clear (P1)

- [X] T011 [US3] Tests: billing-front's item 3 and its message on the page, no `unchecked-namespace`; the renamed-code copy (built in the test from the fixture text) giving item 3 `AMOUNT_NOT_POSITIVE` at :22 and item 5 the stale `AMOUNT_INVALID` at :21; golden `test/golden/billing-front.txt`
- [X] T012 [US3] Make them pass in `src/coverage.js` and `src/screens.js`

## Phase 6: User Story 4 - twitter-ui verification run (P2)

- [X] T013 [US4] Tests: twitter-ui's Timeline page with its states and item 4; the stated screen names equal the distinct ui trigger names of `eventline-axi triggers` on all four fixtures (SC-005); the fixtures equal `specs/068-frontline/examples/` byte for byte (FR-010)
- [X] T014 [US4] Make them pass

## Phase 7: CLI, CI and docs

- [X] T015 Tests in `test/cli.test.js`, each writing to a temp dir through `--out`: exit 0 and the golden on billing, the default output name in the current directory, exit 1 on a model that does not parse and on wrong arguments, exit 74 on a missing file
- [X] T016 Implement `bin/frontline.mjs`
- [X] T017 In `.github/workflows/ci.yml`, add the frontline measure step to the build job and `products/frontline` to the disclosure-guard `packages`
- [X] T018 Run docs-steward maintain mode for `products/frontline/README.md`; send the team lead the plan hash and exact edits and wait for the owner's approval; set `.documentation/project.json` root back to `.` before committing
- [X] T019 Run the root `npm test`, `npm run measure` in `products/frontline`, the CLI on the four fixtures and the renamed copy, and Chromium screenshots beside the contract PNGs; check `git diff --stat origin/main -- products/eventline products/archline pages.json scripts pages` is empty and no file mode changed
- [ ] T020 Open the pull request and watch CI until green

## Dependencies

- T001, T002 first; T003 before T004; each test task before its implementation.
- T004 before T006; T006 before T008 and T010; T010 before T012 and T014; T016 after T010; T017 after T001; T018 after T016; T019 and T020 last.
- Tasks share `src/` modules in sequence, so none is marked `[P]`.

## Strategy

- One pull request, test-first, MVP after Phase 5 (the contract's section 7 demo); Phase 6 is the agreed verification run.
