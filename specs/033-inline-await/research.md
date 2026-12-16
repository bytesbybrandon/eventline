# Research: inline-await

## R1: Where the check runs

- Decision: in `awaitIssues` in `lib/rules/core.js`, as the first finding for each read model with `@awaits`, before its per-name findings.
- Rationale: `awaitIssues` already filters to read models with `@awaits` and returns early when there are none, so the check adds one comparison per such read model and nothing for other models. Emitting it first there satisfies FR-005, and `inline-foreign-event`, emitted earlier by `viewIssues`, keeps its place.
- Alternatives considered: in `viewIssues` next to `inlineIssues`. Rejected because the finding would then come before `inline-foreign-event` or need reordering, and every read model would pay for the check.

## R2: What counts as inline

- Decision: `view.update === 'inline'`, the value the parser sets from `@update(inline)`. `async` and an absent `update` are not checked.
- Rationale: the check reads only what the model states, as FR-003 requires; `inline-foreign-event` and `lagging-guard` use the same field.
- Alternatives considered: none; the field is the only stated source.

## R3: The finding

- Decision: one warning per read model line on `view.line`, with the message FR-002 fixes; the awaited names come from `view.awaits` in written order, joined with `, `.
- Rationale: the fix applies to the whole read model, so one finding per line (Clarifications Q2). Repeating the names in `@awaits(...)` form shows the reader exactly what to drop.
- Alternatives considered: one finding per name, rejected by the owner.

## R4: Interaction with other rules

- Decision: `unknown-await`, `unrelated-await` and `inline-foreign-event` are unchanged and fire next to `inline-await` (Clarifications Q3).
- Rationale: if the modeler takes the `@update(async)` fix, those findings still apply.

## R5: Catalogue example

- Decision: the good example is the complete model in FR-006, which checks with no finding under core; the bad example is the same model with `@update(inline)` and starts with `// counterexample`.
- Rationale: verified on main: the good model produces no finding, and the bad model differs only in the update mode, so after this change it produces exactly one, `inline-await`. `inline-foreign-event` stays quiet because `swipeRight` records `pair-matched` in the same store.

## R6: Effect on shipped content

- Decision: no example, docs model or golden changes.
- Rationale: a scan of all 23 examples and eventline docs blocks on main found no read model with both `@update(inline)` and `@awaits`. `examples/swipe-right.dsl` and the `docs/CONSISTENCY.md` models are `@update(async)`, and the "Read your own writes" block in `docs/LANGUAGE.md` has no `@update`. The two docs sentences are prose, outside any model block, so `test/consistency-guide.test.js` is unaffected.

## R7: Release

- Decision: the version is not bumped here; the PR body carries a release note saying that a read model stating both `@update(inline)` and `@awaits` now gets an `inline-await` warning.
