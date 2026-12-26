# Implementation Plan: fix a gap in frontline's app

**Branch**: `feat/frontline-app-fixes` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Decisions

1. **One pure function decides an edit.** `settle(text, seen, gap, ask)` in `src/lib/frontline-fix.ts` returns the new text, or the line to copy and why. It finds the element by the gap's line, not its name, so equal names and codes are told apart.
2. **The engine judges the edit.** For a new annotation, `settle` tries the place after each line of the element, from the first, and keeps the first one that passes FR-003. For a code in an existing `@front.message(...)`, it edits that annotation, and offers the line to copy when the annotation runs over several lines. The tries are bounded by the element's lines, and they run only on a press.
3. **The landing page keeps its answers map** and calls the same writer, so there is one place that writes annotations.
4. **Edits reach the text through the editor's `apply`**, as the smallest changed range. That gives one browser undo step. The Undo button applies the reverse of the last change the same way.
5. **The shared editor is used as it is.** `src/components/model`, `src/lib/model`, `src/lib/eventline-app.ts` and eventline's `site/app` leave the frontline build's forbidden list; productline's store, panels and pages stay on it. The editor gets a new key per example, so one model's undo never reaches another's. `frontline.css` gives it frontline's look from outside: full height, no rounded box, no resize grip. Its completion needs the parsed model, so the adapter returns that too.
6. **The hidden pane is clipped**, with `aria-hidden` and its text box out of the tab order, because `display: none` and `inert` damage undo. One key handler ignores undo and redo in full screen.
7. **The width and the hidden state** are in local storage under frontline's own keys, since `prefKey` would give them archline's name.
8. **Marks are a layer beside the editor**, placed by its line height and moved by listening for its scroll from the outside, so the editor's files stay as they are. Lines do not wrap in it, so a line's place is its number times the line height.
9. **What a line belongs to** comes from the drawn parts' first and last lines and the findings' lines, in a pure function with tests.

No dependency is added, and nothing changes in `products/frontline`.

## Files

Under `products/productline/app/`.

| File | Change | In |
|---|---|---|
| `src/lib/frontline-fix.ts`, `test/frontline-fix.test.js` | New: `settle`, and the fixtures, shapes and hand edits as tests. It calls the writer in `frontline-gaps.ts`, and stands apart so that `/` does not load it | A |
| `src/hooks/use-fixes.ts`, `src/components/frontline/Fix.tsx` | New: an action's write, Undo and focus, and its control | A |
| `src/components/frontline/Coverage.tsx` | The controls under each gap | A |
| `src/components/frontline/ModelPane.tsx` | New: the editor, the handle, hide and show | A |
| `src/hooks/use-model-pane.ts` | New: the width and the hidden state | A |
| `src/pages/Frontline.tsx`, `src/lib/frontline.ts` | The actions, Undo, the text kept per example, the parsed model for completion | A |
| `Board.tsx`, `src/lib/frontline-view.ts` | A screen is known by its name and whether it is stated | A |
| `src/styles/frontline.css` | The mock's handle, forms and hidden pane | A |
| `vite.config.ts`, root `scripts/app-suites.js` | The editor allowed in frontline's build; its files start frontline's browser tests too | A |
| `src/pages/FrontlineDocs.tsx` | The reworded sentence | A |
| `e2e-frontline/fixes.spec.ts`, `panes.spec.ts` | New: every action, Undo, Ctrl+Z, the pane, axe | A |
| `e2e-frontline/budget.spec.ts`, `frontline.spec.ts` | They find the new editor. The budget waits for the engine's mark, since the editor marks `pl:painted` too | A |
| `PERFORMANCE-STANDARDS.md` | The new weights, through docs-steward | A, B |
| `src/lib/frontline-lines.ts` and its test | New: the element and mark of each line | B |
| `ModelPane.tsx`, `Screen.tsx`, `Board.tsx`, `src/lib/frontline.ts` | Marks, lighting, and the small controls of FR-024 | B |
| `e2e-frontline/marks.spec.ts` | New | B |

## Risks

- **Undo is tested in Chromium only**, as is the whole suite. The editor's `apply` rests on `execCommand`, which browsers call obsolete and still support.
- **"Put it on" can raise the gap count**, because a command that reaches a screen now needs its messages. The page says so.
- **Lane-intel is improving the editor's completion**, and frontline would get it without work here. A change there now also runs frontline's browser tests.
- **Spec 080 changes the coverage panel next**, so A keeps the heading and cells as they are.
