# Tasks: a live frontline page in the app

**Input**: `specs/075-frontline-web/spec.md` and `plan.md`.
Tests come first in each phase; `[P]` marks tasks that touch different files.

## Phase 1: Rows shared with the CLI (FR-001, FR-002)

- [X] T001 `products/frontline/test/rows.test.js`: `countsOf`, `screenRows` and `findingRows` on `billing.dsl`, printed with the CLI's formatter, equal `frontline-axi`'s home counts and its `screens` and `check` tables.
- [X] T002 `products/frontline/src/rows.js` with the three functions moved from `bin/cli.mjs`; `src/index.js` exports them; `bin/cli.mjs` imports them; frontline's tests and goldens pass unchanged.

## Phase 2: Adapter and parity (FR-005, FR-006, FR-012, FR-016)

- [X] T003 The app's `test/frontline.test.js`: parity on every fixture against the CLI's eventline, the binary's `-f json` counts and `draw -o` on `billing.dsl`, the parse error text, the examples equal the fixtures, and `frontline-view.ts`'s `statesOf`, `gapsOn` and address round trip.
- [X] T004 The app lists `frontline-axi`; `npm install`; only the app's lockfile hunks; file modes restored.
- [X] T005 `src/lib/frontline.ts`, `src/lib/frontline-view.ts`, `src/types/frontline.d.ts`, `src/examples/frontline/*.dsl`; T003 passes.

## Phase 3: The frontline build (FR-003, FR-004, FR-007, FR-017)

- [X] T006 `src/routes.ts`, `src/route-tables/frontline.tsx`, `same-export.ts`, `src/frontline-main.tsx`.
- [X] T007 `vite.config.ts`: the mode, the entry swap, `FORBIDDEN` both ways; `package.json` build and `e2e:frontline`; `eslint.config.js` and `check-engine-rule.mjs`; `check-route-weights.mjs`; `e2e/serve.mjs`.
- [X] T008 The leak experiment on each build, recorded for the pull request, and reverted.

## Phase 4: The page (FR-008 to FR-011, FR-013 to FR-015)

- [X] T009 `e2e-frontline/frontline.spec.ts` and `playwright.frontline.config.ts` (FR-018).
- [X] T010 [P] `src/styles/frontline.css` from the mock's `front.css`, `app.css` and `gen.css`.
- [X] T011 `src/components/frontline/Screen.tsx`, `Board.tsx`, `Coverage.tsx` and `src/pages/Frontline.tsx`; lint, typecheck, build, route weights, all three e2e suites pass.

## Phase 5: The site (FR-020 to FR-023)

- [X] T012 `test/build-pages.test.js`, then `pages.json`, `scripts/build-pages.js`, `pages/index.html`.
- [X] T013 [P] `scripts/dev.mjs`: the frontline mode at its address, the mocks at `<site>frontline-mocks/`.
- [X] T014 [P] `.github/workflows/ci.yml`: `npm run e2e:frontline` in the archline app job.
- [X] T015 A staged Pages tree and `node scripts/a11y.js`.

## Phase 6: Docs and delivery (FR-024)

- [X] T016 docs-steward maintain on `products/frontline/README.md` and the root `README.md`; the plan hash to the team lead; wait.
- [X] T017 Root `npm test`, `npm run measure` in `products/frontline`, measured CC; merge `main`; open the pull request; watch CI.
