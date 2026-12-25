# Tasks: The Model aspect, first slice

**Input**: [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md)
Tests come first in each phase; `[P]` marks tasks on different files.

## Phase 1: Setup

- [ ] T001 Move the app's `eventline-axi` to the 1.30.0 tarball and update the root lockfile (R7, FR-006) in `products/productline/app/package.json`
- [ ] T002 Add the three alias entries and `optimizeDeps.include` (R1, FR-001, FR-005), and the new paths to `FORBIDDEN.archline` (FR-007), in `products/productline/app/vite.config.ts`
- [ ] T003 Add the `keptOnly` patterns rule with the adapter exempt (FR-002) in `products/productline/app/eslint.config.js`, and a sample view to `scripts/check-engine-rule.mjs`
- [ ] T004 Add `"test": "node --test test/"` (R6) in `products/productline/app/package.json`

## Phase 2: Foundations

- [ ] T010 [P] Test: duplicate keeps `project`, a practice copy has the model only (FR-015, FR-019) in `products/productline/test/contract.test.js` and `store.test.js`
- [ ] T011 Store `duplicate` keeps `project` in `products/productline/src/project/store.js`
- [ ] T012 [P] Test, then `createParseCache` (R2, FR-053) in `products/productline/app/test/parse-cache.test.ts` and `src/lib/model/parse-cache.ts`
- [ ] T013 [P] Test against `playground.js`, then the highlighter port (R3, FR-021) in `test/highlight.test.ts` and `src/lib/model/highlight.ts`
- [ ] T014 [P] Test, then `statusOf` (FR-051, FR-052) in `test/status.test.ts` and `src/lib/model/status.ts`
- [ ] T015 The adapter and its types (FR-001, FR-002, FR-005, FR-050) in `src/lib/eventline-app.ts` and `src/types/eventline-app.d.ts`

## Phase 3: User Story 1, the projects menu (P1)

- [ ] T020 e2e: menu, open, new, rename, duplicate, delete and undo, saved state, title, practice rows, failure messages, in `e2e-productline/projects-menu.spec.ts`; change the 071 specs FR-062 names
- [ ] T021 `use-project`: cached parse, `savedState`, `rename`, `duplicate`, `remove`, `restore`, practice rows, in `src/hooks/use-project.ts`
- [ ] T022 `ProjectsMenu` and `ProjectBar` in `src/components/productline/`
- [ ] T023 `projectBar` prop (FR-008) in `src/components/archline/Workspace.tsx` and `AppHeader.tsx`; the bar in `src/pages/Project.tsx`; the list out of `ModelPanel.tsx` (FR-018)

## Phase 4: User Stories 2 and 3, the editor (P1)

- [ ] T030 e2e: completion, editing help, undo steps, Esc then Tab, destroy, a11y in `e2e-productline/editor.spec.ts`
- [ ] T031 `ModelEditor`, `CompletionList` in `src/components/model/`, in place of the text box in `ModelPanel.tsx`

## Phase 5: User Story 4, Format and status (P2)

- [ ] T040 e2e: Format, refusal, parse error, status, mark in `e2e-productline/format-status.spec.ts`
- [ ] T041 `StatusLine` with Format in `src/components/model/StatusLine.tsx`

## Phase 6: User Story 5 and checks

- [ ] T050 e2e: Model alone has nothing of Architecture, header fit (FR-054), axe with menu and list open (SC-005) in `e2e-productline/model-checks.spec.ts`
- [ ] T051 Timing e2e and the 30 kB fixture with its script (SC-002, SC-003, R9) in `e2e-productline/editor-timing.spec.ts` and `e2e-productline/fixtures/`
- [ ] T052 Check FR-003 by hand: the dev server offers a suggestion from `complete.js`. Run `npm test`, lint, typecheck, build, both e2e suites; record route weights before and after and measured CC
- [ ] T053 Walk parity.md in both apps and fill its walk columns
