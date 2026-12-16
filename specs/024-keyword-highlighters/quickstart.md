# Quickstart: keyword highlighters

1. `node scripts/build-site.js`, then `git diff site/playground.js` shows no change.
2. `npm test` passes, including the stale `HEAD` check and the fake-keyword test.
3. `cd docs-site && npm run build` succeeds, and a docs page with `event item-added { id }` colors `event` as a keyword and `item-added` as an event.
4. Add a fake entry to a copy of the list passed to `declarationPattern` in a test and see its sample match and its name form not match.
