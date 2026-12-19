# Tasks: Reject readmodel from [...] with a hint

**Input**: `specs/051-readmodel-from-error/`
**Tests**: in `products/eventline/test/parser.test.js`, `keywords.test.js`, `rules.test.js`, `guarantee.test.js` and `site.test.js`.
Paths below are under `products/eventline/`.

## Phase 1: Setup

- [ ] T001 Rebase onto `main` if #187 has merged; run `npm test` from the root and `node scripts/bench.js` on main, keeping the table

## Phase 2: User Story 1 - Get told that readmodel from [...] is not a statement (P1)

- [ ] T002 [US1] Tests: the hint, in order, at the line of the word, for `readmodel from [X] -> ...` on one line, with `-> ...` on the next line, `readmodel` and `from [X]` on separate lines, `readmodel // c` then `from [X]`, `readmodel @note("x") from [X]`, `readmodel from[X]`, `readmodel from [X] == 1`, `readmodel from [X] => ...`, `policy P = readmodel from [X] -> ...`, inside a `context` (line 2), and `view` for each word form, naming `view`; the message ends with ` (line N)` and has no `, found`, in `test/parser.test.js`
- [ ] T003 [US1] Add `readsLikePolicy` and `fromHint` and the new `FORMS` entry before the read model form; drop the read model form's `readmodel from [` exclusion; update the FORMS comment, in `lib/parser.js`
- [ ] T004 [US1] Tests: for an event named `readmodel` or `view`, `automation-reads-event` suggests only `"from [Pending...] -> ..."`, with and without `policy Name =`; `test/rules.test.js:325` unchanged, in `test/rules.test.js`
- [ ] T005 [US1] Leave out the `<event> from [...]` suggestion for an event named `readmodel` or `view` in `lib/rules/profile.js`
- [ ] T006 [US1] Add `readmodel from [X] -> w -> go()` and `view from [X] -> w -> go()` to `BROKEN` in `test/guarantee.test.js`
- [ ] T007 [US1] Test: the site bundle `site/eventline.js` rejects `readmodel from [X] -> w -> go()` with the same message as the library (SC-001), in `test/site.test.js`

## Phase 3: User Story 2 - Keep an event called readmodel or view (P1)

- [ ] T008 [US2] Tests: the kept forms parse as on main: `readmodel`/`view` `-> w -> go(id)`, `{ id } -> ...`, `--[g]-->`, `@note("x") -> ...`, `{ id } from [X] -> ...`, the actor form, `readmodel Totals(id) = ...`; `view from [a] = [E] => { a }`, `view from[a] = ...`, `view from [a]` with `= [E] => { a }` on the next line, and `readmodel from [a] = [E] => { a }` declare a read model named `from`; the `:157` loop drops the rejected form and the `:162` assert moves to `readmodel { id } from [X]`, in `test/parser.test.js`
- [ ] T009 [US2] Change the highlighter sample at `test/keywords.test.js:51` to `readmodel { id } from [Cart] -> w -> go(id)`
- [ ] T010 [US2] Rewrite `test/fixtures/guarantee/forms.dsl:56` as `readmodel { cartId } from [CartView] -> lister -> list(cartId)`; regenerate goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and record each golden change for the PR

## Phase 4: Polish

- [ ] T011 Add a note on `readmodel from [...]` and `view from [...]` being parse errors, with what to write instead, under "Reading through a read model" in `docs/LANGUAGE.md`; one sentence per line, no em dashes
- [ ] T012 Run `node scripts/build-site.js`, `npm test` from the root, and report the `site/eventline.js` gzip size
- [ ] T013 Run `node scripts/bench.js` on the branch alternating with main; 50x many-repeat if a cell moves more than 5%
- [ ] T014 Run the quickstart
- [ ] T015 Open the PR to `main` with both bench tables, the bundle size, the golden explanations, the release-note line (minor: "`readmodel from [...]` and `view from [...]` are now parse errors with a hint; write `from [...] -> ...`, `<event> from [...] -> ...` or `every ... from [...] -> ...`; `readmodel from [a] = ...` declares a read model named `from`"), and a note that the docs-steward refresh is skipped (#97); no version bump

## Dependencies

- Tests before their implementation (T002 before T003, T004 before T005); T003 before T006 to T010; polish last.

Totals: 15 tasks; US1 6, US2 3, setup and polish 6.
