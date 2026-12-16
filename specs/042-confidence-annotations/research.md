# Research: confidence-annotations

## R1: Where the checks run

- Decision: a new `confidenceIssues(model)` in `lib/rules/core.js`, appended to the list in `check` after `tagIssues`.
- Rationale: `tagIssues` already walks `Model.recordings(cmd)` and `policy.rules[].emits` with the branch, edge or rule line for `tags-on-recording`, which is the line FR-003 asks for; the statements carry `annotations` and `line` as the parser keeps them.
- Alternatives considered: checks in the parser. Rejected by the owner's answer (validation rules; the model still parses). Folding the checks into `tagIssues`. Rejected because it mixes two features in one function and pushes its complexity further over budget.

## R2: Statements checked for placement

- Decision: `model.commands` (name `command "actor -> name"`, `cmd.line`), `model.boundaries` (`boundary "Name"`), `model.views` (`read model "Name"`), `model.policies` (`policy ${policyWho(pol)}`, `pol.line`) and `model.declarations` (`event declaration "name"`, `d.line`), each reported when `'confidence' in annotations`.
- Rationale: these are every statement whose `annotations` the parser keeps (`parseAnnotations` callers in `lib/parser.js`); a fact's annotations are dropped, and a read-model automation has none (spec Edge Cases).
  `policyWho` gives `Ship` for a named policy and `on "order-placed"` or `on "every 5 minutes"` for an unnamed one, as `from-facts` and `policy-guard` already use.
- Alternatives considered: a generic list of placements per annotation. Rejected: only `@confidence` is in scope (FR-005).

## R3: Reading a confidence value

- Decision: `confidenceProblems(value)` returns the list of problems in FR-006a's order from the value as the parser keeps it:
  an array (written more than once) gives only `@confidence is written more than once`;
  `true` (bare) gives `the level is missing`;
  a string (`@confidence<low>`) gives `a value without a key` and `the level is missing`;
  an object gives `a value without a key` when it has positional values (the parser's `_` key, never shown), `the level is missing` when it has no `level`, `level "<value>" is not high, medium or low` when `level` is not exactly one of the three, and `unknown key <k>` for each other key except `reason` and `asOf`, in written order.
- Rationale: `parseAnnotations` stores a bare annotation as `true`, an angle-bracket one as a string, a parenthesised one as `parseKeyValues` output (positional values under `_`, the raw text as a non-enumerable property), and a repeated one as a list; `Object.keys` keeps insertion order, which is written order.
  `@confidence()` gives `{}`, so the level is missing.
- Alternatives considered: re-reading the raw text. Rejected: the key-value split already answers every case the spec asks for, and a key written twice is out of scope (spec Edge Cases).

## R4: One finding per annotation

- Decision: a misplaced confidence gets only `confidence-placement` and is never passed to `confidenceProblems`; a recording gets one `confidence-level` finding when the problem list is not empty, with the problems joined by `; `.
- Rationale: spec US2 scenario 5 and the owner's approval of one finding listing every problem.

## R5: Catalogue examples

- Decision: use the bad and good examples from FR-006 verbatim.
- Rationale: `test/rules.test.js` checks that each bad example reports its rule under `slicerm` and each good one does not; `test/block-comments.test.js` parses every example.
  Neither bad example raises the other rule.

## R6: Exit code and compatibility

- Decision: no exit code change.
- Rationale: `validate` exits 1 only on unaccepted `error` findings, and both rules are `warn`.
  Every existing `@confidence` in examples, site examples, docs fences and tests is a valid recording (spec Reproduction), so findings, the guarantee goldens and diagrams stay unchanged; the docs fence tests parse the rewritten fragments.

## R7: Docs

- Decision: change `docs/LANGUAGE.md` and `docs/GLOSSARY.md` exactly as FR-007 says, and leave the `asOf` values in every example as written.
- Rationale: `time_expr` appears only in `confidence_fields` and its own definition, so removing it loses nothing.
  Before editing, check whether a docs test parses `text` fences marked `// fragment`; if so, the bracketed fragments must still pass it.

## R8: Performance

- Decision: run `node scripts/bench.js` three times before (medians in plan.md) and after, and put both tables in the PR.
- Rationale: `lib/rules/` is P0 (PERFORMANCE-STANDARDS.md); the added work is one `in` check per statement and per recording, expected inside run-to-run noise.
