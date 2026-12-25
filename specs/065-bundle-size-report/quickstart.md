# Quickstart: bundle sizes reported by CI, with fixed limits

1. From the repository root, run `node products/eventline/scripts/bundle-sizes.js`.
   Expected: a table of the three bundles with their gzip bytes, limits, change `n/a` and status `within`; exit 0.
2. Run `node products/eventline/scripts/bundle-sizes.js --base origin/main`.
   Expected: the same table with each change against `main` (`0` on an unchanged bundle).
3. Lower `site/diagrams.js` in `products/eventline/bundle-limits.json` below its size and run `npm test` and step 1 again.
   Expected: both fail, naming `site/diagrams.js`, its size, its limit and the limits file, and saying raising a limit needs the owner's OK; the report still prints its table first.
   Restore the file.
4. Run `node products/eventline/scripts/bench.js`.
   Expected: the timing table, then a size line for each of the three bundles.
5. Open the pull request.
   Expected: the build job's summary shows the table, and the pull request has one size comment that a new push edits instead of repeating.
