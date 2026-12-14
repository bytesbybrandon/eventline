# Assessment: empty-policy-step-test

- Slug: empty-policy-step-test
- Date: 2026-12-14
- Source: https://github.com/bytesbybrandon/eventline/issues/94
- Verdict: valid (missing regression coverage, behavior itself correct)
- Severity: low

## Report

Source URL: https://github.com/bytesbybrandon/eventline/issues/94, host github.com, branch taken: allowlisted (the ticket was written in this session; its text is quoted from the request).

> PR #78 made a policy step with an empty event list a parse error, for both `-> []` and `-> worker -> []`, without a test.
> Add a test that both forms fail with the message `Policy on "<event>" needs a command or at least one event after ->`, reported on the step's line, and that ordinary policy steps still parse.
> Also fix the four-space indent on the moved `const what` line in `parsePolicy` (`lib/parser.js`) and rebuild `site/eventline.js`.
> `parsePolicy` is a P0 function, so include `node scripts/bench.js` before and after in the PR.

## Symptom

Observed: an empty policy step is rejected correctly, but no test covers it, so a regression would pass the suite; and one line in `parsePolicy` is indented four spaces inside a two-space block.
Expected: a test pins both empty forms to the exact message and line, and the code is consistently indented.

## Reproduction

On `origin/main` at `af0b341`:

```
node -e 'const {parse}=require("./lib"); for (const s of [
  "event a { id }\n\na { id }\n  -> []",
  "event a { id }\n\na { id }\n  -> w -> []",
  "event a { id }\n\na { id }\n  -> w -> go(id)",
  "event a { id }\n\na { id }\n  -> [b { id }]"]) {
  try { parse(s); console.log("OK") } catch (e) { console.log("ERR line", e.line, "|", e.message) } }'
```

Observed:

```
ERR line 4 | Policy on "a" needs a command or at least one event after -> (line 4)
ERR line 4 | Policy on "a" needs a command or at least one event after -> (line 4)
OK
OK
```

`grep -rn "needs a command or at least one event" test/` returns nothing: the behavior is untested.
`sed -n 434p lib/parser.js` shows `    const what = ...` with four leading spaces where the surrounding statements use two.

## Suspected Code Paths

- `lib/parser.js:452`: throws the empty-step error with `rline`, the step's own line. Correct; needs coverage.
- `lib/parser.js:434`: the `const what` line moved by commit `3ef7022` ("Reject empty policy rules", PR #78) with a four-space indent.
- `test/parser.test.js`: home of parser tests; the new test belongs here.
- `site/eventline.js`: generated bundle of `lib/`; rebuilt by `node scripts/build-site.js`, which the site tests compare against.

## Root Cause Hypothesis

Confidence: high.
PR #78 added the check at `lib/parser.js:452` and moved `const what` up to line 434 so the new message could use it, without adding a test and without re-indenting the moved line.

## Proposed Remediation

Preferred:
- Add one test in `test/parser.test.js` that `-> []` and `-> worker -> []` each throw a `ParseError` whose message is `Policy on "a" needs a command or at least one event after ->` and whose `line` is the step's line, and that a command step and an event step still parse.
- Re-indent `lib/parser.js:434` to two spaces.
- Run `node scripts/build-site.js` to refresh `site/eventline.js`.
- Run `node scripts/bench.js` before and after; whitespace cannot change speed, but the project rule requires both tables for a P0 function.

Files likely to change: `test/parser.test.js`, `lib/parser.js`, `site/eventline.js`.
Alternative: add the cases to the guarantee fixtures in `test/fixtures/guarantee/parse-errors.json`; rejected as primary because a focused parser test states the line requirement more directly, but noted if the maintainer prefers fixtures.

## Risks

- The rebuilt bundle may differ only in that one line; any larger diff means `site/eventline.js` was stale on main and should be noted.
- Bench numbers vary with machine load; compare runs taken close together.

## Open Questions

None.
