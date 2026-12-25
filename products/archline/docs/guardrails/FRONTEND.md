# Frontend Guardrail: archline

The browser app in `app/` is built against the Dyad workbench at `e073b39`, the final design target (spec 010).
`app/DESIGN.md` holds the design choices, and `app/src/styles/theme.css` holds the values.

## UI shape

- Three screens: the landing page (`/`), the workspace (`/app`) and five docs pages (`/docs/<slug>`), plus a not-found page.
- The workspace shows the diagram with a header for the three style settings and the panel tabs Import model, Arch, Load, Services, Data, Trace, Timeline and Metrics.
- There is no requirement panel: every choice is an `.arch` line (ADR-0016), written as text or through the panels.
- The baseline diagram shows on a first visit; import, reset, undo, share and export stay visible.

## Interaction

- Every drawn node lists what caused it, and the Trace panel lists the diagram as text.
- The engine's message shows next to the input it refused, and the document stays as it was; nothing fails silently.
- Everything works from the keyboard: a skip link starts every page, and undo, redo, arrows and Escape work as in Dyad.
- Motion stops when the system asks for reduced motion, and motion that keeps going has a control to stop it.

## Visual

- Light only: the page declares `color-scheme: light`.
- Ink on paper in the workspace, white on blue for the landing and docs pages, IBM Plex Sans, IBM Plex Mono and Archivo, served from the app's own files.
- Colours, pixel sizes and `white` or `black` classes come only from the theme and `tailwind.config.ts`; ESLint rejects them in components.
- WCAG 2.2 AA is the target on every page and panel, at 1440 by 900 and 390 by 844.

## Layout and weight

- Below 1024 px the workspace header moves the three style toggles into the Document menu, so it fits a phone (#285).
- Below 360 px the header's buttons, gaps and padding, and the docs title block, tighten so 320 px fits with 24 px targets (WCAG 1.4.10 and 2.5.8, #289); `app/e2e/header-fit.spec.ts` checks 320 to 1024 px.
- `npm run build` fails when `/` or a docs page loads over 200 kB of compressed script, or `/app` over 285 kB (spec 010 SC-007, `app/scripts/check-route-weights.mjs`, `app/docs/design-gaps.md`).
