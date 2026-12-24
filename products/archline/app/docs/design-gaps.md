# Design gaps

What [design-binding.json](../design-binding.json) can't claim yet, measured against the shared frontend guide (the FE numbers).
Carried from the Dyad workbench's record of 2026-12-21 and checked against archline's app on 2026-12-24.
Only accessibility blocks; the rest are warnings.
Remove an entry when it is fixed.

## Accessibility

- **Not tested:** a screen reader, forced colours and increased text spacing.
- **Reflow at 320 px** is tested by `e2e/reflow.spec.ts`, `e2e/header-fit.spec.ts` and the axe check of the workspace at 320 px.
  Code, tables, the diagram and the docs page list still scroll sideways inside the page, which WCAG 1.4.10 allows for content that needs two dimensions.

## Component boundary

- **Toasts bypass the boundary** (FE-13).
  `src/pages/Index.tsx` imports `sonner` directly.
  `src/components/AppToaster.tsx` wraps only the part that shows them.
- **Nothing stops the next one.** The lint rules don't yet refuse imports of `sonner` or `@radix-ui/*` outside `src/components/ui`.

## Tokens

- **No exact comparison of token values** (FE-17), so a changed value is only noticed by eye.
- **Some values are written twice** in `theme.css`: the paper, ink and blue exist as HSL for the interface and as hex for the diagram.
  A rebrand has to change both.

## Motion

- **Panning glides by script.** `use-canvas-gestures.ts` moves the diagram on after a drag, and respects reduced motion.
  It isn't behind a port (FE-21), which seems right while there is no motion library.

## Component metadata

There is no description of the components and tokens for agents.
`DESIGN.md` and the shadcn/ui docs are the closest.

## Remaining checks

- **Visual drift:** no screenshot comparison yet; spec 010 phase 4 adds one against the Dyad design.
- **Page size of the workspace** (spec 010 SC-007): `/app` loads 259.6 kB of compressed JavaScript, over the 200 kB ceiling for a public page, so it has its own ceiling of 285 kB.
  `npm run build` reports every route and fails when `/` or a docs page is over 200 kB, or `/app` is over 285 kB.
- **Performance:** [PERFORMANCE-STANDARDS.md](../../PERFORMANCE-STANDARDS.md) sets budgets for the engine only; the app has none of its own (FE-30).

## Brand record

There is no record of what the archline brand means: its name, voice and logo.
`DESIGN.md` covers how it looks and `PRODUCT.md` who it is for.

## Public pages

These apply once the site is public, even as a prototype:

- **No page views are counted** (FE-28).
  It needs the owner's Umami website ID, and a privacy page that says so.
- **The pages are empty without script** (FE-22).
  Everything is drawn in the browser.
