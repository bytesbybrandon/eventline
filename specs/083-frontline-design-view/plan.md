# Implementation Plan: the full design and token files in frontline's app

**Branch**: `feat/frontline-design-view` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

## Decisions

1. **The engine draws; the app only places it.** `src/lib/frontline-design.ts` is the adapter over `frontline-axi/design`, apart from `frontline.ts`, so that the landing page does not load the design. The run's result is kept whole beside the plain copy the page uses today, because the design reads the parsed model.
2. **The engine's HTML goes in as HTML.** It escapes every text of the model and writes every token out again itself (spec 080 FR-022). A browser test opens a model and a tokens file full of markup, with `javascript:` names, a closing style tag and `url(` in token values.
   It finds none of it as elements, attributes or link addresses, and no request leaves the page while they are open.
3. **Links and buttons are caught by one listener** on the drawn screen. Links carry the app's own screen names through `to`. A button's part is the engine's part at the same place in the list, and the same order gives each part its line for the light, so nothing changes in `products/frontline`.
4. **The theme is a `style` on the drawn screen**, as the engine writes it, and the engine's CSS stands inside `.gen--design`. Nothing is set on the page itself.
5. **Tokens are kept as the file's text under a key of their own**, `frontline.app.v1.tokens.<model id>`. eventline's store keeps its record and does not change. The controller in `frontline-models.ts` moves the key with the model: a copy takes it, a delete removes it and its Undo restores it.
6. **The model's name decides nothing about tokens.** The two mock files ship beside their examples and are used until the person opens or removes one, which makes the copy.
7. **The design is loaded with the page**, not on the first switch: the weight fits, and the switch is then instant.
8. **The wireframe's styles stay in the wireframe.** The app's rules for a drawn screen are held to `.gen--wire`, so they never change the design. A browser test compares each element's style with the engine's own page.
9. **The tokens file has a menu in the top bar**, beside Identity. Above the screens it would push them down, and a screen must stay in its place when the level changes.
10. **The page in the last tab gets a base address of its own.** Without it each `#` link in the frame opened the app inside the frame; the wireframe page's line links had that fault too.
11. **The address is written again after a move in the history** (FR-014), by the listener that spec 082's follow-up added for Back.

## Files

| File | Change |
|---|---|
| `src/lib/frontline-design.ts` (new), `src/lib/frontline.ts`, `src/types/` | The design's functions and types, and the engine's own result |
| `src/lib/frontline-models.ts`, `src/hooks/use-models.ts` | Tokens kept, copied, removed and restored with their model, test first |
| `src/lib/frontline-view.ts` | `level` in the address |
| `src/components/frontline/Design.tsx` | New: one drawn screen, its links, buttons and light |
| `src/hooks/use-look.ts`, `src/hooks/use-menu.ts`, `src/components/frontline/Pick.tsx` | New: whose look is drawn, and what the models menu and the switch already did, shared |
| `src/components/frontline/Tokens.tsx` | New: Identity, open, download, remove, and what the file sets or gets wrong |
| `Board.tsx`, `DropFile.tsx`, `ModelNotice.tsx`, `pages/Frontline.tsx`, `styles/frontline.css` | The switch, the design in the board, `.json` drops |
| `src/examples/frontline/*.tokens.json` | The mock's two files |
| `vite.config.ts`, `scripts/app-suites.js` | The new files are frontline's only |
| `test/frontline-models.test.js`, `test/frontline.test.js`, `e2e-frontline/design.spec.ts` | Every story and edge case, compared with the mock at 1280, 820 and 390 px |
| Docs page, README, `PERFORMANCE-STANDARDS.md` | Through docs-steward |

No dependency is added.

## Risks

- `Frontline.tsx` is at the complexity limit, so the switch and the tokens live in their own components and hook.
- Every thumbnail is drawn again when the theme changes. On 80 screens in Chromium, a switch to the design takes 154 ms and a new tokens file 141 ms (medians of 7).
  A key takes 39 ms until the screens are drawn, without the pause of 300 ms, and took 38 ms before; in the full design it takes 31 ms.
- A page of an old version in another tab leaves the tokens key behind when it deletes a model. It is small, and it stays: clearing keys that have no model could remove a person's file for good, when the list of models can't be read or another tab holds a Delete with its Undo still open.
- Keep mine, after a clash of two tabs, puts the other tab's text in a model of its own without the tokens. The open model keeps them.
