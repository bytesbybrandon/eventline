# Tasks: eventline's eventmodeling and slicerm rule sets as extensions, and deprecation notes

**Input**: `specs/050-rulesets-as-extensions/`
**Tests**: `products/eventline/test/rulesets.test.js` (new), `test/open-catalogue.test.js`, `test/guarantee.test.js` (goldens unchanged); `packages/kernel/test/{rules,readonly,conformance}.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` on the unchanged branch; record `node scripts/bench.js` on main (alternating later) and the bundle size (62,109)

## Phase 2: Foundational (kernel)

- [X] T002 Tests: a `Map` and a `Set` from a `vm` context read through the read-only view, mutators refused (`packages/kernel/test/readonly.test.js`)
- [X] T003 Realm-independent `Map` and `Set` test in `packages/kernel/lib/readonly.js`
- [X] T004 Tests: with `profiles`, a check on an off rule is never called and one on an active rule is; without `profiles` every check is called; a cross-profile report gives `rule-failed`, cause `profile-outside`, verbatim message, and the next rule runs (`test/rules.test.js`); conformance fails a cross-profile fixture under `rules` (`test/conformance.test.js`)
- [X] T005 Skip and `profile-outside` in `packages/kernel/lib/rules.js`; comment; README bullet

## Phase 3: Foundational (eventline host)

- [X] T006 `Model.needsImpliedReadModel` in `lib/model.js` with its budget block; board uses and re-exports it
- [X] T007 `lib/rules/profile.js`: `hotspotOpen(model)` split from `hotspotIssues`; no board import; `actorKind` through `Model.prototype`
- [X] T008 `deprecated-construct` catalogue entry; `lib/rules/deprecations.js` (`DEPRECATED`, `deprecatedConstructs`)
- [X] T009 `lib/rules/host.js` (`HOST`, the two set checks, `runSets`); fixed host in `lib/rules/profiles.js` and `host()` in `lib/rules/extensions.js` built from it

## Phase 4: User Story 2 - Everything checks as on 1.23 (P1)

- [X] T010 [US2] Tests: FR-004a after `enrich` on both paths for every example under the four profiles and `example:strict`; through `check()` with and without the example extension, plus a throwing set check through the deprecations seam; run counts per profile on both paths; Q3 order pin; `RULES` equals 1.22 plus `deprecated-construct`
- [X] T011 [US2] `check()` with `runSets` or `ext.sets`, no named rule set; `enrich` keeps a carried subject; `run()` splits eventline set findings; guarantee goldens unchanged

## Phase 5: User Story 1 - The contract on eventline's own rules (P1)

- [X] T012 [US1] Tests: conformance with `host: true` on `test/fixtures/eventline-host.js` for each example; a second `eventline` definition through `check` and `validate --extension`; each set check reports only its host rule's profile; `check`'s source names no set function
- [X] T013 [US1] `test/fixtures/eventline-host.js`

## Phase 6: User Story 3 - Deprecation notes (P2)

- [X] T014 [US3] Tests: nothing reported with no replacement under any profile; each entry with a replacement recorded under `eventmodeling`, `workshop`, `slicerm` (message, line, subject, endLine, slice) and none under `core`; the edge cases; restored in `finally`

## Phase 7: User Story 4 - Docs (P3)

- [X] T015 [US4] `node scripts/build-rules-doc.js`; `docs/LANGUAGE.md` at the system block and `@trigger`; `docs/ARCHITECTURE.md` host definition and own loop; kernel README

## Phase 8: Polish

- [X] T016 `node scripts/build-site.js`; bundle size; `npm test`
- [X] T017 Bench main and branch alternating; `--extension` timing at 50x with the skip on and off; budget blocks of changed P0 functions
- [X] T018 PR with release note, kernel 0.1.1 note, bundle, bench and timing tables
