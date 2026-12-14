# Implementation Plan: Teach decisions that depend on an event not having happened

**Branch**: `feat/absent-facts-82` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

Add an "Absence checks" part to Primitive 1 in `docs/LANGUAGE.md`, after its example and before Primitive 2, with a username claim example.
Reword the `optional-on` catalogue entry and its finding message in `lib/rules/core.js` so the message names the fact and suggests its `*` form with a `count(...)` guard.
Regenerate `docs/RULES.md` and the site bundle, and update the one test that quotes the old wording.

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
test/syntax.test.js       # the test that matches the old message
test/absence.test.js      # new: example checks clean under every profile; message content
site/eventline.js         # rebuilt
```

**Structure Decision**: no new files in `lib/`; contracts are not needed because no interface changes.

## Complexity Tracking

None.
