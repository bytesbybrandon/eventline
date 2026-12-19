# Implementation Plan: Reject readmodel from [...] with a hint

**Branch**: `feat/readmodel-from-180` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

## Summary

A new statement form in `FORMS` in `products/eventline/lib/parser.js`, tried just before the read model form, matches `readmodel` or `view` when, after optional annotations, the scanner finds `from [...]` with no `=` after the closing `]`, and throws a `ParseError` with the hint at the statement's line.
The read model form drops its old `readmodel from [` exclusion, so `readmodel from [a] = ...` declares a read model named `from`, as `view from [a] = ...` does.
`automation-reads-event` stops suggesting `<event> from [...]` for an event named `readmodel` or `view`.
Tests, the guarantee fixture and its goldens, and `docs/LANGUAGE.md` follow.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` from the root (`products/eventline/test/parser.test.js`, `keywords.test.js`, `guarantee.test.js`, `rules.test.js`, `site.test.js`).
**Target Platform**: Node library and CLI; the parser and rules are bundled into `site/eventline.js`.
**Project Type**: library plus CLI plus static site, in an npm workspace (`products/eventline`).
**Performance Goals**: `parseOne` is P0 (parse + check + board under 50 ms at 30 kB); the new check runs only after the words `readmodel` and `view` and is O(length of the annotations and the bracket list).
**Constraints**: `lib/` stays pure; `site/eventline.js` under 64,000 bytes gzip (main about 62,530); docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: two library files, one doc, four test files, one fixture and its goldens.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the change is in `lib/parser.js` and `lib/rules/profile.js`, no file or network access | pass |
| II. Model is the source of truth | a confusing text is now an error rather than a silent event; no model gains anything it does not state | pass |
| III. One implementation | one detection helper and one hint function, used by the one form | pass |
| IV. Performance | P0 path benched against main; the check is skipped for every other word | pass, to be measured |
| V. Generated docs | no rule catalogue change, so `RULES.md` is not regenerated | pass |
| VI. Verified changes | test-first; site rebuilt; goldens regenerated on purpose and explained | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/051-readmodel-from-error/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md                 # next state
```

### Source Code (repository root)

```text
products/eventline/lib/parser.js                        # readsLikePolicy + fromHint; new FORMS entry; read model form loses its exclusion; FORMS comment
products/eventline/lib/rules/profile.js                 # automation-reads-event: only "from [...]" for an event named readmodel or view
products/eventline/docs/LANGUAGE.md                     # one short note in "Reading through a read model", naming readmodel and view
products/eventline/test/parser.test.js                  # :157 loop and :162 assert; new tests for the error (one line, two lines, // comment, annotation, policy Name =, context, view) and the kept forms, including view from [a] with "= [E] => { a }" on the next line
products/eventline/test/keywords.test.js                # :51 sample becomes readmodel { id } from [Cart] -> w -> go(id)
products/eventline/test/rules.test.js                   # new case for an event named readmodel; :325 unchanged
products/eventline/test/guarantee.test.js               # BROKEN gains the readmodel and view forms
products/eventline/test/fixtures/guarantee/forms.dsl    # line 56 becomes readmodel { cartId } from [CartView] -> ...
products/eventline/test/fixtures/guarantee/*.json       # regenerated with UPDATE_GOLDENS=1, explained in the PR
products/eventline/site/eventline.js                    # rebuilt by node scripts/build-site.js
```

**Structure Decision**: the detection stays a `FORMS` entry, the same place #158's `extension` form and the other keyword-versus-name decisions live, so `parseOne` and its order-is-behavior comment remain the one place that decides what a statement is.

## Complexity Tracking

None.
