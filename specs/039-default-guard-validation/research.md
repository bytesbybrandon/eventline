# Research: default-guard-validation

## R1: Where the checks run

- Decision: a new `branchOrderIssues(cmd, id)` in `lib/rules/core.js`, called from `branchIssues`, which already handles `default-rejects` and `missing-default` per command.
- Rationale: `check` calls `branchIssues` once per entry of `model.commands`, which is exactly one declaration block (FR-005), and `id` is already `actor -> name` as the messages need (FR-007a).
- Alternatives considered: a check in the parser. Rejected by the owner's answer (validation rules, the model still parses).

## R2: One pass and precedence

- Decision: walk `cmd.branches` once with a 1-based position `n`, a default count `k`, a flag for "a default has been seen" and a `Map` from guard text to its first position.
  A default after the first gets `duplicate-default`; any other branch after the first default gets `default-not-last`; before the first default, an empty guard (`guard === ''`) gets `empty-guard`, and a guard already in the map gets `duplicate-guard`; otherwise the guard is added to the map.
- Rationale: one `if` chain gives FR-000's precedence directly and keeps the pass O(b).
- Alternatives considered: four separate rules each walking the branches, then removing overlaps. Rejected as more code and a second pass.

## R3: Branch positions and the always edge

- Decision: positions count `cmd.branches` only.
- Rationale: the parser stores the `always` edge in `cmd.always`, outside `branches` (`lib/parser.js` around line 479), so FR-006 holds with no extra code.

## R4: Empty and repeated guard text

- Decision: compare the guard strings as the parser keeps them.
- Rationale: `parseGuard` already collapses whitespace with `squash`, so `--[ ]-->` and `--[ /* x */ ]-->` arrive as `''`, and `--[a  b]-->` equals `--[a b]-->`; case is kept (spec Assumptions).
  A default branch has `guard: null` and is never compared.

## R5: Outcome text

- Decision: `refusing with CODE` when `b.reject` is set, else `recording [e1, e2]` from `b.emits[].event` joined by `, `, or `recording nothing` when there are none.
- Rationale: FR-007a; a default that refuses still counts as a default (spec Edge Cases), and its outcome reads `refusing with CODE`.

## R6: Catalogue examples

- Decision: use the bad and good examples from FR-007 verbatim.
- Rationale: `test/rules.test.js` checks that each bad example reports its rule under `slicerm` and each good one does not; `test/block-comments.test.js` parses every example.
  Each bad example has a default after or alongside the offending branch, so it raises only its own rule among the four.

## R7: Exit code and compatibility

- Decision: no exit code change.
- Rationale: `validate` exits 1 only on unaccepted `error` findings (`lib/commands/validate.js`), and all four rules are `warn`.
  No example, site example or fixture triggers them (spec Reproduction), so the guarantee goldens and diagrams stay unchanged.

## R8: Performance

- Decision: run `node scripts/bench.js` before (recorded in plan.md) and after, and put both tables in the PR.
- Rationale: `lib/rules/` is P0 (PERFORMANCE-STANDARDS.md); the added work is one Map and one pass per command, expected inside run-to-run noise.
