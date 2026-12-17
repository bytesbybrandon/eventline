# Tasks: Namespaced annotations and a warning for unknown annotations

**Input**: `specs/046-namespaced-annotations/`
**Tests**: `products/eventline/test/namespaced-annotations.test.js`, `test/annotations-known.test.js`, `test/api.test.js`, `test/site.test.js`, `packages/kernel/test/exports.test.js`, `packages/kernel/test/nearest.test.js`.

## Phase 1: Setup

- [ ] T001 Record `node scripts/bench.js` before (done in plan.md) and run `npm test` on the unchanged branch

## Phase 2: Foundational

- [ ] T002 Kernel tests: `./nearest` in the pinned exports map; `@productline/kernel/nearest` and `lib/words.js` give the same `distance` and `nearest`, in `packages/kernel/test/`
- [ ] T003 Move `distance` and `nearest` to `packages/kernel/lib/nearest.js`, re-export from `words.js`, add the subpath to `package.json`
- [ ] T004 Add `ANNOTATIONS` to `lib/keywords.js` and export it from `lib/index.js`

## Phase 3: User Story 2 - Namespaced annotations in the parse output (P1)

- [ ] T005 [US2] Tests: every element kind, bare and with value, `raw` as written with comments, spacing and `)` in a string, JSON locations including `events[].declared.namespaced`, a command in two blocks, a policy with `from [...]` annotations, no `namespaced` key without one, in `test/namespaced-annotations.test.js`
- [ ] T006 [US2] Parse `@ns.name` in `parseAnnotations`, copy with `nsOn` on every element in `lib/parser.js`, and `declared.namespaced` in `lib/model.js`

## Phase 4: User Story 3 - Parse errors (P1)

- [ ] T007 [US3] Tests: fact, emission, `@eventline.x` (also on a fact), `@Arch.op`, `@Eventline.x`, `@arch.op<1s>`, `@arch.`, each message and line
- [ ] T008 [US3] `noNs` in `parseFact` and `parseEmissions`, and the checks in `parseAnnotations`

## Phase 5: User Story 1 - unknown-annotation (P1)

- [ ] T009 [US1] Tests: `@slcie`, `@plannd`, `@p99`, every known name on every element, once per name per element, line; scan of `lib/` reads against `ANNOTATIONS`; no `unknown-annotation` in `examples/` or checked docs snippets, in `test/annotations-known.test.js`
- [ ] T010 [US1] `lib/rules/annotations.js` and the catalogue entry; wire into `check`

## Phase 6: User Story 5 - unchecked-namespace (P2)

- [ ] T011 [US5] Tests: once per namespace, count and plural, first line, only unloaded namespaces
- [ ] T012 [US5] `unchecked-namespace` in `lib/rules/annotations.js` and the catalogue entry

## Phase 7: User Story 4 - Extensions (P1)

- [ ] T013 [US4] Tests with `@productline/kernel/example`: declared reaches the parser, undeclared, wrong kind, the extension's report, ambiguous commands, one command in two blocks, two named policies on one event, workshop keeps severity, finding shape, a load-time error throws
- [ ] T014 [US4] `lib/rules/extensions.js` (host, element list, registry, `runCarrier`, mapping), `KINDS` export from `lib/rules/ids.js`, lazy require and `subjectAt` in `lib/rules/index.js`

## Phase 8: Browser bundle

- [ ] T015 Tests: `api.test.js` allows `@productline/kernel/nearest`; `site.test.js` budget 64,000, stub present, kernel messages absent
- [ ] T016 Stub `lib/rules/extensions.js` in `scripts/build-site.js`; highlight `@ns.name` in `site/playground.js` and `docs-site/src/code/eventline.tmLanguage.json`

## Phase 9: Polish

- [ ] T017 Document in `docs/LANGUAGE.md` (section 9 and the grammar), `docs/ARCHITECTURE.md`, `PERFORMANCE-STANDARDS.md` (budget and bundle row); run `node scripts/build-rules-doc.js`
- [ ] T018 Run `node scripts/build-site.js`, `npm test` from the root, and the quickstart (`parse -f json` of every example equals main)
- [ ] T019 Bench after: alternating main and branch runs, median of three; many-repeat 50x runs for any cell over 5%
