# Tasks: Open rule catalogue with tiers and namespaces, and composable profiles

**Input**: `specs/049-open-catalogue/`
**Tests**: `products/eventline/test/open-catalogue.test.js` (new), `test/cli-commands.test.js`, `test/api.test.js`, `test/site.test.js`, `test/rules.test.js`, `test/guarantee.test.js`; `packages/kernel/test/{rules,conformance,exports}.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` on the unchanged branch; snapshot main's `RULES` and `rules --format json` and main's guarantee goldens for the comparison tests and the golden diff script; record `node scripts/bench.js` on main

## Phase 2: Foundational (kernel)

- [X] T002 Tests: `runRules` turns a throwing check, a `rule-outside` finding and a `finding-shape` finding into one `rule-failed` with `cause` and the null fields, drops that rule's other findings, and still runs the other rules; `exports.test.js` pins `./profiles` and `./diagnostics`; conformance keeps its namespacing message and fails a throwing rule as `rules`
- [X] T003 Per-rule catching in `packages/kernel/lib/rules.js`; the two exports in `packages/kernel/package.json`; `conformance.js` reads `rule-failed`; README entries table

## Phase 3: Foundational (eventline profiles)

- [X] T004 Tests: every `RULES` entry has `namespace: 'eventline'` and `tier: 'core'`; `RULES` and `rules --format json` equal main's apart from those two fields (key order included); `listOf` and `resolve` (both options, empty list, bare names, unknown name message, cache)
- [X] T005 `PROFILE_DEFS`, `namespace`, `tier` and derived `slicerm` in `lib/rules/catalogue.js`; new `lib/rules/profiles.js`; `test/api.test.js` and `test/site.test.js` allowances

## Phase 4: User Story 2 - Everything works as on 1.22 (P1)

- [X] T006 [US2] Tests: for every example and the four profiles, `{ profile: p }` and `{ profiles: ['eventline:' + p] }` give identical findings, each equal to main's plus `namespace` and `tier`; `validate` text output unchanged
- [X] T007 [US2] `check()`, `enrich()` on resolved profiles in `lib/rules/index.js`; slicerm and workshop branches removed; `Pass profile or profiles, not both`; regenerate guarantee goldens and run the strip-and-diff script against main's

## Phase 5: User Story 1 - Mix profiles with an extension (P1)

- [X] T008 [US1] Tests: `['eventline:eventmodeling', 'example:strict']` gives `many-events` and `unowned-command` at `warn`; `['example:strict', 'eventline:workshop']` gives `many-events` at `info`; extension finding shape (category, profile, subject, slice, no docs); rule with a profile runs only under it; `rule-failed` through `check` with other rules running; unknown `arch:desgin` message
- [X] T009 [US1] Host from the catalogue, `run(model, extensions, names)` with `runRules`, `registryFor()` in `lib/rules/extensions.js`; extension rule findings shaped in `lib/rules/index.js`

## Phase 6: User Story 3 - `@accept` by namespace (P1)

- [X] T010 [US3] Tests: `many-events` and `eventline.many-events` alike; `example.unowned-command` accepted when loaded; not loaded: no `accept-invalid`, `not checked: example (1 accept)`, mixed counts; `example.no-such-rule`, `kernel.x`, an invariant, malformed text and missing reason messages; `accept-unused` naming `ns.rule`
- [X] T011 [US3] `acceptIssues()` in `lib/rules/profile.js`, `accepted()` in `lib/rules/index.js`, `uncheckedNamespaces()` in `lib/rules/annotations.js`

## Phase 7: User Story 5 - The board under a list (P2)

- [X] T012 [US5] Tests: to-do read model under each eventline list, under `['example:strict']` with the extension, not under `core`; `profile` and `profiles` share the cache; unknown profile message from `render`
- [X] T013 [US5] `buildBoard()` in `lib/diagram/board.js`, `render()` in `lib/diagram/index.js`

## Phase 8: Command line and User Story 4 (P1, P2)

- [X] T014 Tests in `test/cli-commands.test.js`: repeatable `--profile` on `validate`, `diagram`, `diagrams`; `-p nope` new message; `example.unowned-command` and `kernel.` prefixes in text output; `rules` columns, `rules --extension`, `rules --profile example:strict`; JSON fields
- [X] T015 `bin/eventline-axi`, `lib/commands/{validate,diagram,rules}.js`

## Phase 9: Polish

- [X] T016 `scripts/build-rules-doc.js` columns and slicerm from the profile; regenerate `docs/RULES.md`; `EVENTLINE-AXI.md`, `docs/LANGUAGE.md`, `docs/ARCHITECTURE.md`
- [X] T017 `node scripts/build-site.js`, bundle size; budget blocks of changed P0 functions; `npm test`; bench on main and branch alternating; PR with bench tables, bundle size, golden diff output and release note
