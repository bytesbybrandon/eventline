# Test: empty-policy-step-test

- Slug: empty-policy-step-test
- Date: 2026-12-14
- Attempt: 1
- Result: verified

## Summary

The empty policy step error is now pinned by a test that fails when the check is removed and passes with it.
The original reproduction still gives the expected error for both empty forms and parses both ordinary forms.
The whole suite passes, and the bundle differs from main only in the re-indented line.

## Checks Performed

| Check | Command | Result | Note |
|---|---|---|---|
| Original reproduction | `node -e` script from assessment.md | pass | Both empty forms throw the message at line 4; both ordinary forms parse |
| Regression test, pre-fix | check disabled, `node --test --test-name-pattern="empty event list" test/parser.test.js` | fail as expected | Recorded in fix.md |
| Regression test, post-fix | `node --test --test-name-pattern="empty event list" test/parser.test.js` | pass | 1 pass, 0 fail |
| Full suite | `npm test` | pass | 367 tests, 367 pass, 0 fail, exit 0 |
| Indent | `sed -n 434p lib/parser.js` | pass | Two leading spaces |
| Bundle | `node scripts/build-site.js`; `git diff --numstat site/eventline.js` | pass | 1 line added, 1 removed: the indent |
| Bench | `node scripts/bench.js` before and after | pass | Within noise; tables in fix.md |
| Lint, type-check | none configured | not-run | The project has neither |

## Output Excerpts

```
ERR line 4 | Policy on "a" needs a command or at least one event after -> (line 4)
ERR line 4 | Policy on "a" needs a command or at least one event after -> (line 4)
OK
OK
# pass 1  # fail 0
# tests 367  # pass 367  # fail 0
```

## Residual Risks

None beyond bench noise from machine load.

## Recommendation

Open a pull request closing #94 with the bench tables from fix.md.
