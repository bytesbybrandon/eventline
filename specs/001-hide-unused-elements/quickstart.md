# Quickstart: Hide unused elements by default

## Prerequisites

- Node.js 22
- Repository dependencies installed with `npm install`

## Automated checks

Run from the repository root:

```bash
node --test test/diagram.test.js
node --test test/site.test.js
npm test
node scripts/build-site.js
```

Expected outcome:

- Board tests cover a used read model, an unused read model, cascade pruning, zero-consumer emitted events, and toggle-equivalence (`showUnused: true` equals the old board).
- Site tests confirm the control exists in the playground and app markup and that the bundle stays in sync.
- The full test suite passes.
- `scripts/build-site.js` completes without drift.

## Manual checks

1. Run `npx serve -l 4173 site` from the repository root.
2. Open `http://localhost:4173/app/`.
3. Paste a model with one used read model and one unused read model.
4. Confirm the unused read model is absent by default.
5. Turn on the show-unused control and confirm the hidden read model and its arrows appear.
6. Reload the page and confirm the control remains on.
7. Open the app in a fresh browser profile or clear the stored preference and confirm the control starts off.
8. Open a shared playground link and confirm the board starts filtered when no saved preference exists.
9. Draw a containers or context diagram and confirm it is unchanged.

## Performance check

Run before and after the code change:

```bash
node scripts/bench.js
```

Expected outcome:

- The P0 edit loop remains under 50 ms at 30 kB.
- The bundle size remains at or under 60 kB gzip or any growth is recorded in the pull request.
