# Implementation Plan: Query events by tag in a decision, with several queries per decision

**Branch**: `feat/tag-queries-84` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`parseFact` takes `#name: value` entries out of a command's `on [...]` fact arguments and stores them as `tags: [{ name, expr, fields }]`, using the same entry reader as #83's `parseTags`, and leaves the other arguments in `args` in written order, joined with `, `.
A `#` entry anywhere else (read model sources, a command's or a policy's `from [...]`) is a parse error on that line.
Two core rules join `lib/rules/core.js`: `unknown-tag-query` and `unsourced-tag-query`, both warn.
`command-boundary` and `boundaries` treat a tag query as a stated consistency boundary, and their catalogue text and messages say "a boundary or a tag query".
The board's decides-from label adds `#name` after `*`, and the Mermaid export escapes `#` in labels.
`optional-on` keeps a fact's tags in its suggested `*` form.
`parse -f json` carries the tags with no command change, because it serializes `commands[].on[]` as parsed.
Models with no tag queries print what they print today, except the reworded `boundaries` and `command-boundary` text in `validate`, `rules`, `docs/RULES.md` and four guarantee goldens.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; a new `test/tag-queries.test.js`, plus the rules catalogue test, the Mermaid export test, the playground highlighter test and the guarantee goldens.
**Target Platform**: Node CLI; the parser, model, rules and diagrams are also bundled as `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: parse, check and one board render under 50 ms at 30 kB; the work is linear in the facts and tags written, and an untagged fact pays one `#` test per argument.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; `site/eventline.js` at or under 60 kB gzip.
**Scale/Scope**: parser, core rules, catalogue, board, export, playground highlighter, docs site grammar, four docs, one new test file, four regenerated goldens.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, rules and diagrams stay free of file and network access | pass |
| II. Model is the source of truth | the board labels only the tags a fact states; no bracket is inferred | pass |
| III. One implementation | one tag entry reader shared by declarations and queries; site rebuilt | pass |
| IV. Performance | P0 functions touched (`parseFact`, `parseTags`, core `check` groups, `decideLabel`/`placeDecides`); budget blocks updated; bench before and after in the PR | pass |
| V. Generated docs | both rules in `lib/rules/catalogue.js`; `docs/RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `node scripts/bench.js` | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/015-tag-queries/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/tag-queries.md
```

### Source Code (repository root)

```text
lib/parser.js                 # tagEntry shared by parseTags and parseFact; parseFact(text, line, { tags }) splits # entries out of args
lib/rules/core.js             # tagQueryIssues; placementIssues and modelIssues count tag queries; optionalOnMessage keeps tags
lib/rules/catalogue.js        # unknown-tag-query, unsourced-tag-query; reworded boundaries and command-boundary
lib/diagram/board.js          # decideLabel adds #name after *
lib/diagram/export.js         # escape # in Mermaid labels, not in click hrefs
site/playground.js            # color #name like an annotation
docs-site/src/code/eventline.tmLanguage.json  # same
docs/LANGUAGE.md              # tag queries under Absence checks; Boundaries; Tags part; grammar
docs/GLOSSARY.md              # Tag query entry; Tag and boundary entries
docs/EVENT-MODELING.md        # DCB sentence and table row
docs/RULES.md                 # regenerated
test/tag-queries.test.js      # parse, errors, rules, board label, Mermaid, JSON, untagged equality
test/fixtures/guarantee/{undrawable,stray,unscoped,example-rate-limiter}.json  # reworded messages, regenerated on purpose
site/eventline.js             # rebuilt
```

**Structure Decision**: the tag query reader lives in `parseFact`, because a query is part of a fact and the fact's line is the command's line.
Both rules live in `lib/rules/core.js` as one `tagQueryIssues` group beside #83's `tagIssues`, because they belong to the core profile.
One `hasTagQuery(cmd)` test is shared by `placementIssues` and `modelIssues`.

## Complexity Tracking

None.
