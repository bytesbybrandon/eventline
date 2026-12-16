# Implementation Plan: Teach decisions that depend on an event not having happened

**Branch**: `feat/absent-facts-82` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

Add an `#### Absence checks` heading at the end of Primitive 1 in `docs/LANGUAGE.md`, before Primitive 2.
It defines a plain fact (an `on [...]` fact without `*`, which needs at least one matching event), says a `*` fact without a window reads every matching event and may read none, and shows a full username claim model that is not a fragment.
Reword the `optional-on` catalogue entry, and make `lib/rules/core.js` raise one finding per marked fact: a plain fact gets its `*` form with the same arguments and a `count(...)` guard; a `*` fact is told it can already be empty and to drop `@optional`.
Regenerate `docs/RULES.md` and the site bundle; no existing test quotes the old wording, so none needs updating.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`, including `test/docs-examples.test.js` and `test/rules.test.js` (RULES.md matches the catalogue).
**Target Platform**: Node CLI and the browser bundle.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: unchanged; the message is built only when the rule fires.
**Constraints**: docs use one sentence per line and no em dashes.
**Scale/Scope**: one docs section, one catalogue entry, one message, one test.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | message text only | pass |
| II. Model is the source of truth | no drawing change | pass |
| III. One implementation | site bundle rebuilt | pass |
| IV. Performance | no hot-path change; bench not required for a message string, run once for the record | pass |
| V. Generated docs | RULES.md regenerated from the catalogue | pass |
| VI. Verified changes | `npm test`, `build-site.js`, `build-rules-doc.js` | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/007-absence-checks/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/docs.md
```

### Source Code (repository root)

```text
docs/LANGUAGE.md          # Absence checks part under Primitive 1
lib/rules/catalogue.js    # optional-on description and fix
lib/rules/core.js         # optional-on message names the fact and its * form
docs/RULES.md             # regenerated
test/absence.test.js      # new: the docs example has no errors or warnings under core, workshop, eventmodeling and slicerm; message content for plain, argument-free and * facts
site/eventline.js         # rebuilt
```

**Structure Decision**: no new files in `lib/`; contracts are not needed because no interface changes.

## Complexity Tracking

None.
