# Implementation Plan: Declare tags on events for dynamic consistency boundaries

**Branch**: `feat/event-tags-83` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

The declaration parser reads annotations after the field list with the existing `parseAnnotations`, and turns a `@tags` entry into a list of `{ name, expr, fields }`, failing on the declaration's line for every misuse in the spec.
The `event` statement match widens to accept `event name @tags`, so a tag list with no field list reaches the declaration parser and fails there.
`Model.finalize` copies the tags onto `events[].declared.tags`, only when there are any.
Two core rules join `lib/rules/core.js`: `unsourced-tag-value` on the declaration's line and `tags-on-recording` on the recording's line.
`events` gains a `tags` column and `parse` a `tags` table, both only when some event has tags.
The board, the diagrams and every untagged model's output stay byte for byte the same.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; a new `test/tags.test.js`, plus the `events` and `parse` cases in `test/cli-commands.test.js`, the rules catalogue test and the guarantee goldens, which must not change.
**Target Platform**: Node CLI; the parser, model and rules are also bundled as `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: parse, check and one board render under 50 ms at 30 kB; the tag work is linear in the tags written and adds nothing for untagged models beyond one regex alternative and one emptiness test per declaration and emission.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; `site/eventline.js` at or under 60 kB gzip.
**Scale/Scope**: four library files, two commands, one catalogue, four docs, one new test file.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, model and rules stay free of file and network access | pass |
| II. Model is the source of truth | the board and diagrams draw nothing new; tags appear only in text outputs | pass |
| III. One implementation | the playground and app use the same parser and rules; site rebuilt | pass |
| IV. Performance | P0 functions touched (`parseOne` forms, the declaration parser, `Model.finalize`, core `check`); budget blocks updated; bench before and after in the PR | pass |
| V. Generated docs | both rules in `lib/rules/catalogue.js`; `docs/RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, `node scripts/bench.js` | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/012-event-tags/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/outputs.md
└── checklists/tags.md
```

### Source Code (repository root)

```text
lib/parser.js               # widen the event declaration match; read annotations and @tags on declarations; parseTags
lib/model.js                # finalize copies tags onto events[].declared.tags when present
lib/rules/core.js           # tagIssues: unsourced-tag-value and tags-on-recording
lib/rules/catalogue.js      # both rules, core, warn, with examples
lib/commands/events.js      # tags column when any event has tags
lib/commands/parse.js       # tags table after boundaries when any event has tags
docs/LANGUAGE.md            # Tags under Predefined events; grammar line
docs/GLOSSARY.md            # Tag entry
docs/EVENT-MODELING.md      # one sentence in the DCB part
EVENTLINE-AXI.md            # events tags column, parse tags table
docs/RULES.md               # regenerated
test/tags.test.js           # parse, errors, rules, outputs, untagged byte equality
site/eventline.js           # rebuilt
```

**Structure Decision**: tag parsing lives beside the declaration parser in `lib/parser.js`, and both rules live in `lib/rules/core.js` as one `tagIssues` group, because they belong to the core profile.
The joined `name: expr` string is built in each command from `declared.tags`; it is one line in each and needs no shared helper.

## Complexity Tracking

None.
