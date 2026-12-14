# Fix: empty-policy-step-test

- Slug: empty-policy-step-test
- Date: 2026-12-14
- Attempt: 1
- Status: applied

## Summary

- Added a parser test pinning the empty policy step error for `-> []` and `-> w -> []`: exact message, `ParseError`, and the step's line.
- The same test checks that a command step and an event step still parse.
- Re-indented `const what` in `parsePolicy` from four spaces to two.
- Rebuilt `site/eventline.js`.

## Changes

| File | Change | Note |
|---|---|---|
| `test/parser.test.js` | New test "a policy step with an empty event list is an error on that step's line" | Placed after the existing error-message test |
| `lib/parser.js` | Line 434 indent, four spaces to two | Whitespace only |
| `site/eventline.js` | Rebuilt by `node scripts/build-site.js` | Same one-line whitespace change |

## Tests Added or Updated

- `test/parser.test.js`: one new test, four assertions.

## Pre-fix Failure Evidence

The parser already rejected empty steps, so the bug was missing coverage.
To show the test guards the behavior, the check at `lib/parser.js:452` was disabled temporarily (`if (false) throw ...`) and the test run:

```
node --test --test-name-pattern="empty event list" test/parser.test.js
  error: 'Missing expected exception:   -> []'
  name: 'AssertionError'
# pass 0
# fail 1
```

The file was restored from a copy before any other change.

## Local Verification

- `node --test --test-name-pattern="empty event list" test/parser.test.js`: pass 1, fail 0.
- `npm test`: 367 tests, 367 pass, 0 fail.
- `node scripts/bench.js` before and after (whitespace only, so differences are noise):

Before:

```
scale      bytes    parse ms  check ms  board ms  loop ms
1x         2646     0.78      0.53      1.00      0.74
10x        25857    2.03      2.00      9.03      8.31
50x        131177   9.18      7.71      121.89    119.56
50x+@link  131259   4.61      20.64     114.88    139.38
50x+@board 131259   4.75      119.30    124.36    123.23
site/eventline.js: 175.3 kB raw, 49.9 kB gzip
```

After:

```
scale      bytes    parse ms  check ms  board ms  loop ms
1x         2646     0.64      0.48      0.83      0.74
10x        25857    2.26      2.06      8.89      8.26
50x        131177   8.98      8.05      123.60    123.44
50x+@link  131259   5.97      19.79     122.84    133.93
50x+@board 131259   5.45      123.50    123.51    136.75
site/eventline.js: 175.3 kB raw, 49.9 kB gzip
```

## Deviations from Assessment

None.

## Follow-ups

None.
