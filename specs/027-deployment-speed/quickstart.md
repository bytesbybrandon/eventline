# Quickstart: deployment diagram speed

1. Run `node scripts/bench.js` three times on main's `lib/` (with this branch's bench) and on the branch.
   Expected: the `50x-shared` deploy column drops from about 1,700 ms to under 400 ms, and the 50x deploy column is at most 10 times the 10x one.
2. Run `node scripts/bench.js --write /tmp/tw50.dsl`, then `/usr/bin/time -f %e node bin/eventline-axi diagram deployment /tmp/tw50.dsl -o /tmp/tw50.svg` three times.
   Expected: under 0.300 s each time.
3. Run the comparison script on main and on the branch.
   Expected: 0 differing SVGs across the five kinds, both themes, every fixed input, every recorded test render and the bundle path.
4. Run `npm test` and `node scripts/build-site.js`.
   Expected: all tests pass and only `site/eventline.js` changes, by at most 100 bytes gzip.
