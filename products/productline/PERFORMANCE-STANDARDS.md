# productline project store performance standards

> Saving, linking and exporting a project never holds up the next key.

The project store is pure functions over injected storage, clock, scheduler, ids and the eventline parser, and runs in the browser app.
Its time on screen is counted in the app's interaction budgets (see [the app's standards](app/PERFORMANCE-STANDARDS.md)): it writes one record per 2-second burst of typing, so the key-to-redraw path does not wait on it.

## Tiers

| Tier | Folders | Max CC | Min branch coverage | Max CRAP |
|---|---|---|---|---|
| P1 | `src/` | 12 | 80% | 15 |

The hard ceiling is CRAP 30 everywhere.
`npm run measure` runs the repository's `scripts/measure.js` with `--max-cc 12 --max-crap tier` and the `measure` field of `package.json`; CI runs it on every pull request, and there is no allow list.

## Rules

- One pass over a project's parts per save, link or export; a lookup by id goes through a `Map` built once.
- A new or changed exported function carries a budget block in eventline's form, with its measured CC, branch coverage and CRAP.

## Audit

| Component | Last audit | Status |
|---|---|---|
| CC, coverage and CRAP measured | 2026-12-25 | `npm run measure`: 117 functions, highest CC 11 and highest CRAP 12.9 (`readShare`), 7 below their tier's branch coverage, none over the CRAP limit that fails CI |
