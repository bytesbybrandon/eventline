# Implementation Plan: Warn when a rule is guarded by a value from a lagging read model

**Branch**: `feat/lagging-guard-89` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

A new core rule `lagging-guard` (warn) in `lib/rules/core.js`, beside `freshness` in `factIssues`.
For each `from [...]` read that resolves to a declared read model and is not `@strong`, it collects the command's guards that use the read (alias as a whole word, or the read model name when there is no alias).
If any guard that uses it names no event the command reads in `on [...]` (by name or alias, whole word with `-` as a word character), the rule fires once on the command's line, naming the first such guard; `freshness` is then skipped for that read. Policies are out of scope.
The webhook example is rewritten to decide from `payment-captured*` facts aliased `sameDelivery` and `forInvoice`, its fallback variant and dedup read model are removed, and everything that shows or tests it follows.
The docs stop contradicting the rule: the rate-limiter guards name `count(request-logged)`, the `from [Existing(id) @optional]` advice points to Absence checks, and the bare-word limit is stated. Version 1.10.0 with a release note, as new warnings can appear on existing models.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`, guarantee goldens, docs examples check.
**Target Platform**: Node CLI and the browser bundle.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB; `factIssues` runs per command, and the new work is O(reads x guards x on facts) per command with small constants.
**Constraints**: `lib/` stays pure; docs use one sentence per line and no em dashes.
**Scale/Scope**: one rule, one example, its docs copy, one practice prompt, three tests that read the example.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | rule is a pure function of the model | pass |
| II. Model is the source of truth | the example states what it decides from | pass |
| III. One implementation | site bundle and copied examples rebuilt | pass |
| IV. Performance | P0 check path; bench before and after | pass |
| V. Generated docs | catalogue entry; RULES.md regenerated | pass |
| VI. Verified changes | `npm test`, builds, bench, goldens reviewed | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/008-lagging-guard/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/rule.md
```

### Source Code (repository root)

```text
lib/rules/core.js            # lagging-guard beside freshness in factIssues
lib/rules/catalogue.js       # lagging-guard entry
docs/RULES.md                # regenerated
docs/LANGUAGE.md             # freshness text mentions lagging-guard; duplicate-check advice; bare-word limit
docs/GLOSSARY.md, docs/INTERVIEW_SIMULATION.md  # count(request-logged) in rate-limiter guards
package.json                 # 1.10.0 (release note in the PR)
examples/payment-webhook.dsl # decides from events; dedup read model and dedup-down variant removed
docs/EXAMPLES.md             # the same model
site/app/prompts.json        # payment-webhook requirements follow the model
test/lagging-guard.test.js   # new
test/parser.test.js          # the variants test uses an inline model
test/diagram.test.js         # the variants-merge test uses an inline model
test/fixtures/guarantee/     # example-payment-webhook golden regenerated
site/eventline.js, site copies of examples  # rebuilt
```

**Structure Decision**: the rule lives with `freshness` because it decides whether `freshness` fires.

## Complexity Tracking

None.
