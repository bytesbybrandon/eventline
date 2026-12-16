# Research: service kind

## R1: Where the allowed values live

- **Decision**: `SERVICE_KINDS = Object.freeze(['api', 'worker', 'scheduler', 'gateway'])` in `lib/keywords.js`, re-exported from `lib/index.js`.
- **Rationale**: FR-002 asks for one constant that reaches the browser. `site/app/complete.js` already takes `KEYWORDS` from `lib/keywords.js` in Node and from `window.eventline` in the browser, so a second factory argument carries the list both ways with no copy.
- **Alternatives**: a constant in `lib/rules/core.js` like `TRIGGER_TYPES`, rejected because the editor and the diagrams would need it too; a new `lib/service.js`, rejected as one more module for four words.

## R2: Where `kind` is read

- **Decision**: `serviceKind(service)` in `lib/summary.js`: `typeof kind === 'string' ? kind.trim() : ''`.
- **Rationale**: the parser stores `{ kind }` as `true` and `{ kind: }` as `''` (checked); both count as no kind. The same helper feeds the rule, the diagrams and the outputs.
- **Alternatives**: one generic `serviceText(service, key)` replacing `serviceTeam`, rejected to keep #91's helper untouched.

## R3: The check

- **Decision**: `serviceIssues(model)` in `lib/rules/core.js` returns one `warn` `service-kind` finding per service whose `serviceKind` is non-empty and not in `SERVICE_KINDS`, on `service.line`, with the message `Service <name> has kind "<value>". Use api, worker, scheduler, gateway.`.
- **Rationale**: mirrors `trigger-type`; exact, case-sensitive match (owner decision).
- **Category**: no existing category fits an attribute value (`triggers` is about reaching commands, `structure` about missing parts), so `attributes` is added to `CATEGORIES`; `test/rules.test.js` line 42 checks every rule's category is listed there.

## R4: The diagram line

- **Decision**: `serviceSub(service, schedule)` builds `[allowedKind, team ? 'team ' + team : ''].filter(Boolean).join(', ') || 'service'`, then `, runs <schedule>` when there is one.
- **Rationale**: owner decision (kind first, text only, invalid hidden). `people()`, the containers worker loop and the dataflow worker loop all go through `serviceSub` since #91, so the policy-worker box picks up the kind with no further change (FR-006).

## R5: The output column

- **Decision**: `actors` row adds `component: serviceKind(s)` after `team` (`''` for actors); the `parse` services table adds `component` after `team`; `serviceAttributes` skips `kind`.
- **Rationale**: owner decisions (column `component`, invalid kind shown as written). `parse -f json` prints `model.toJSON()` and does not change.

## R6: Completion

- **Decision**: `kindValues(text, lineStart, from, caret)` tests the text from the line start to the word start against `/^\s*service\s+[A-Za-z_][\w-]*\s*\{[^}]*\bkind\s*:\s*$/`. On a match it returns the `SERVICE_KINDS` values that start with the typed word, sorted, as items `{ label, kind: 'service kind', insert, caretOffset }`; `suggest` returns `{ from, to, items }` from it, or `null` when none match, before the two-character guard. With no prefix it answers only when forced.
- **Rationale**: FR-009 asks for values only, at any prefix length; checking before the guard is what lets `kind: s` work unforced. The item's `kind` is the small label the editor shows beside each suggestion (`site/app/editor.js` line 84).
- **Alternatives**: changing the guard globally, rejected because it would change completion everywhere.

## R7: Version and release note

- **Decision**: minor, set at merge; the release note follows FR-014, including that `kind: internal` now warns and that `parse -f json` still carries `attributes.kind`.

## R8: Performance

- **Decision**: `node scripts/bench.js` before and after for `check` and the diagrams; a scratch timing script runs `suggest` 10,000 times on a 30 kB model text, with the caret after `kind: ` in a service and after an ordinary two-letter word, before and after; all tables in the PR. Budget blocks are updated for `serviceIssues` (new), `check`, `serviceSub`, `people` and `suggest`.
