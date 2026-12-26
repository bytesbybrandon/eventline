# Implementation Plan: frontline's landing page

**Branch**: `feat/frontline-landing` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Add the landing page at `/` in the app's frontline build and move the app to `/app`.
Pure functions decide which gaps are open, what an answer does to the model text, and where the film folds; hooks run the engine, move the film and keep the edited model; components only render.

## Technical Context

**Language and tools**: TypeScript, React 19, Vite 8, react-router; nothing new from npm.

**Storage**: one `sessionStorage` key, `frontline.tool-library`, holding the edited model text.

**Testing**: `node --test` for the pure files; Playwright in the existing `e2e-frontline/` suite on its existing port, 4235.

**Engine**: no file in `products/frontline/` changes, except its README.

## Measured before the plan

| Question | Result |
|---|---|
| Does the engine fit in the public page's ceiling? | Yes. With the app page behind `lazy()` and a stub landing that runs the engine and draws a screen, `/` is 175.03 kB of 200 kB. The engine loads with the page, so there is no loading state. |
| Does the model reach zero? | Yes. The draft gives 5 coverage findings, one per check, and 0 other gaps; after the five answers, 0 and 0, with no gap on any screen. |
| Does odd text survive the engine? | Yes, for all 28 strings without a Windows line break, which comes back as a plain one. A line break splits the annotation over two lines, so the page turns any into a space. |
| How long is one run on this model? | About 2 ms in Node. |

## Decisions

| Decision | Choice | Why, and what was not chosen |
|---|---|---|
| Closing a gap | the engine's rerun drops it | A component that marks it closed could disagree with the app. |
| Applying answers | always onto the shipped text, places from the first run's lines, bottom up | Editing the edited text needs undo; line numbers from the bottom up do not shift. |
| Engine run per key | no pause | The model is fixed at about 100 lines, and the words must appear as they are typed, as in the mock. The app keeps its 300 ms pause, since its model can be any size. |
| Carrying the model | `sessionStorage` | It survives a reload in the same tab. Router state is lost when a link opens in a new tab; a query is too long to read. |
| What is under a sheet | a second run at load, with all five example answers | It draws each finished part from the engine instead of by hand. |
| Film each frame | custom properties set from a hook, outside React state | A render per frame would redraw the screens under it. |
| CSS | `landing.css` nested under `.landing`; the app's `body` and `.stage` rules scoped to the app's page | Both pages share one document when the visitor moves between them. |

## Architecture check

| Rule | How this plan meets it |
|---|---|
| Decisions are pure functions apart from React and I/O | `frontline-gaps.ts` and `frontline-film.ts` import no React and touch no DOM |
| The page is a thin entry | `pages/FrontlineLanding.tsx` composes sections and holds no rule |
| Outside things sit behind one adapter | the engine only through `lib/frontline.ts`; storage only through `use-kept-model.ts` |
| One owner for each fact | the engine owns what a gap is; the page asks it again after each change |

## Files

| File | Change |
|---|---|
| `src/examples/frontline/tool-library.dsl` | new; not in `products/frontline/test/fixtures/`, whose loops and bench would change |
| `src/lib/frontline-gaps.ts` | new: `openGaps`, `wordsFor`, `answered`, the example answers |
| `src/lib/frontline-film.ts` | new: `fold`, `heroPull`, `sheetPull` |
| `src/hooks/use-answers.ts` | new: answers, engine runs, marks |
| `src/hooks/use-film.ts` | new: the frame loop, reduced motion, resize |
| `src/hooks/use-kept-model.ts` | new: read and write the session copy |
| `src/components/frontline/landing/` | new: `Film`, `Hero`, `Question`, `Wall`, `Last` |
| `src/pages/FrontlineLanding.tsx`, `src/styles/frontline-landing.css` | new |
| `src/pages/Frontline.tsx` | the fourth example, the kept text, the mark links to `/` |
| `src/components/frontline/Screen.tsx` | export the part box, so a sheet can show one part |
| `src/styles/frontline.css` | scope the app's page rules |
| `src/types/frontline.d.ts` | name the entry fields the gaps use |
| `src/route-tables/frontline.tsx`, `src/routes.ts` | `/` and `/app` |
| `vite.config.ts` | the frontline-only list, frontline's meta description, productline's title |
| `e2e-productline/` | a test that the served HTML's title is `productline` |
| `scripts/check-route-weights.mjs` | `/` at 200 kB, `/app` at 285 kB |
| root `scripts/app-suites.js` | the new paths |
| `test/frontline-gaps.test.js`, `test/frontline-film.test.js` | new |
| `e2e-frontline/` | the app's tests move to `./app/`; new `landing.spec.ts` |
| READMEs and the app's `PERFORMANCE-STANDARDS.md` | through docs-steward, one plan |

`scripts/build-pages.js`, `pages.json`, `pages/index.html`, `scripts/dev.mjs` and `scripts/a11y.js` need no change: the build is one folder, and the dev server already serves every path below the address.

## Complexity and performance

New functions in `src/lib/` and `src/hooks/` stay at or under CC 12, and components at or under 15; no entry is added to the ESLint list.
`answered` is O(n + a) in the model's lines and the answers.
The film's frame does one layout read pass and then writes, for six sheets at most.
`/` and `/app` are reported before and after in the pull request.

## Constitution Check

| Principle | Result |
|---|---|
| Pure library core | no library file changes |
| The model is the only source of truth | every gap, line and screen comes from the engine's result |
| One implementation | the page uses the app's adapter and screen drawing |
| Performance | two route ceilings and one key budget, all in CI |
| Generated docs | README and standards edits through docs-steward |
| Verified changes | unit tests, e2e, module graph, route weights, axe |

## Order

1. The model and the pure files, test first.
2. Routes, the move to `/app`, the build lists and the e2e addresses.
3. The page, section by section, then the film.
4. The kept model, the app's fourth example.
5. Budgets, axe, screenshots next to the mock's, docs.

## Risks

- `vite.config.ts` is shared, so archline's and productline's `dist` folders are compared with `origin/main`'s build before the pull request.
- The page's own code must fit in about 25 kB; the mock's script is 14 kB before compression, so it should.
- Two pages share one document, so a CSS rule can leak; an e2e test moves from the landing page to the app and back.
