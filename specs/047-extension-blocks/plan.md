# Implementation Plan: Extension blocks

**Branch**: `feat/extension-blocks-158` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The parser learns one top-level statement, `extension <ns> {`, read by a new `Scanner.raw(braces)` that bounds the block with `balanced(braces)` counting only `{` and `}` and returns the text as written; the block goes on `model.extensionBlocks`.
`lib/comments.js` reads the same head braces-only, at the top level and in a context body, so block comments are found where the parser reads them.
`extension` joins `KEYWORDS`, so the highlighters, completion and the docs grammar follow.
`unchecked-namespace` counts blocks.
On the Node side, `run()` in `lib/rules/extensions.js` hands each block of a loaded namespace to `runCarrier`, catches what a block's parser throws, and builds one overlay per loaded namespace from the inline annotations (in written order) and the blocks, returned as `overlays` and `factSources` beside the findings.
The browser stub for `lib/rules/extensions.js` is unchanged, so the kernel's carrier and overlay code stay out of the bundle.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: `@productline/kernel` (workspace: `runCarrier`, `buildOverlay`, `KernelError`); no new dependency.
**Storage**: none.
**Testing**: `node --test` through the root `npm test`.
**Target Platform**: Node library and CLI; `lib/` minus `lib/rules/extensions.js` is bundled for the browser.
**Project Type**: npm workspace (`products/eventline`, `packages/kernel`); the kernel is not changed.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB, unchanged within noise. The statement dispatch gains one word test (`w === 'extension'`); `balanced()` gains one boolean test per bracket character; `blockComments()` gains one word in its token pattern, which only fires on `extension ns {`; `uncheckedNamespaces()` adds O(b) for b blocks; the extension step adds O(b) plus the extensions' parsers and one sort of the inline entries (O(n log n), n = namespaced annotations of loaded namespaces), and runs only with extensions.
**Constraints**: the pure entry stays pure; `site/eventline.js` within 64,000 bytes gzip (the owner's budget from #157) and free of the kernel's carrier and overlay messages; `parse -f json` and guarantee goldens unchanged for models without blocks; `balanced()` output unchanged for every current caller; docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: edits to the parser, model, comments scanner, keywords, completion, annotations rule, catalogue, extensions module and docs; one new test file plus additions to three.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the parser, comments scanner, model and rule changes require nothing new; the block carrier is in `lib/rules/extensions.js`, required only when `extensions` is given and stubbed in the browser | pass |
| II. The model is the only source of truth | diagrams and the board ignore `extensionBlocks`; parsed block entries never go on the model | pass |
| III. One implementation | the browser and the CLI parse blocks and count them with the same code; only running a block parser is Node-side, as #157 set | pass |
| IV. Performance | bench before (below) and after; bundle measured on a prototype (+340 bytes gzip) and again after | pass |
| V. Generated docs | `docs/RULES.md` regenerated after the `unchecked-namespace` title and why change | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/047-extension-blocks/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/
├── lib/parser.js                # balanced(braces), raw(braces), the extension form, parseExtension, the `at` offset on namespaced entries
├── lib/comments.js              # extension head in TOKEN and CONTEXT_TOKEN, BRACE pattern, brackets(st, limit, re)
├── lib/model.js                 # extensionBlocks and its JSON key
├── lib/keywords.js              # the extension entry
├── lib/rules/annotations.js     # uncheckedNamespaces counts blocks, through one tally helper
├── lib/rules/catalogue.js       # unchecked-namespace title and why cover blocks
├── lib/rules/extensions.js      # blocks through runCarrier, per-block catch, overlays and factSources
├── site/app/complete.js         # an extension snippet
├── site/playground.js           # HEAD rebuilt by build-site.js
├── site/eventline.js            # rebuilt
├── docs/LANGUAGE.md             # "Extension blocks" after "Namespaced annotations", grammar line, unchecked-namespace paragraph
├── docs/RULES.md                # regenerated
├── PERFORMANCE-STANDARDS.md     # bundle row
└── test/
    ├── extension-blocks.test.js # parse, keyword rows, errors, JSON, unchecked-namespace, extensions and overlays
    ├── block-comments.test.js   # braces-only blocks in the comment scanner
    ├── parser.test.js           # balanced() unchanged for every bracket kind (if not already pinned)
    └── keywords.test.js         # covers extension through KEYWORDS, no edit expected
```

## Design

### Parser

- `balanced(braces)`: when `braces` is true, only `{` raises and only `}` lowers the depth; every other rule (strings, the `//` guard, masked block comments, `Unclosed`) is shared. Called with no argument, it behaves exactly as today.
- `raw(braces)`: `ws()`, remember the opener's offset, `balanced(braces)`, return `this.orig.slice(open + 1, this.i - 1)`. `namespacedAnnotation()` uses `raw()` for `raw`.
- A form placed after `system`: `match: w === 'extension' && /^[ \t]+([\w-]+)[ \t]*\{/.exec(rest)`. Its parse, `parseExtension(sc, model, ctx, line, m)`, checks in order: `ctx` (context error), `ID.test(ns)` (the shared `notNs(ns)` message, also used by `namespacedAnnotation`), `ns === 'eventline'` (reserved); then moves the cursor to the `{` (`sc.i += m[0].length - 1`), reads `sc.raw(true)`, and pushes `{ namespace, text, line, endLine: sc.lineAt(sc.i - 1) }`.
- Written order (spec FR-012): `namespacedAnnotation()` gives each entry a non-enumerable `at`, the offset of its `@`, so the Node side can sort inline entries across elements exactly as written; non-enumerable, so JSON and every `deepEqual` are unchanged (research R3).

### Comment scanner

- `TOKEN` and `CONTEXT_TOKEN` gain `extension(?=[ \t]+[\w-]+[ \t]*\{)` in the word group, so `extension:` as a context attribute still reads as an attribute and only a real head is taken.
- `ON.extension` moves to the `{` and calls `brackets(st, st.s.length, BRACE)`, where `BRACE = /("|\/\/|\/\*)|(\{)|\}/g`; `brackets` takes the pattern as a parameter (default `BRACKET`), so every current caller is unchanged.
- In a context body the scanner then reads the block braces-only, the parser reaches the block and reports the context error (spec FR-002a).

### Model

- `this.extensionBlocks = []`; `toJSON` adds `extensionBlocks` after `workers` only when it is not empty.

### Rules

- `uncheckedNamespaces(model, loaded)`: one `tally(ns, line, i)` helper counts index 0 (annotations) or 1 (blocks) and keeps the earliest line; the annotation walk and a block walk both call it; the message joins the non-zero counts. CC drops from 9 to within 8.
- Catalogue: title `Namespaced annotations or extension blocks no loaded extension checks`; why says eventline keeps them for the extension that owns the namespace and nothing checks them without it.

### Extensions (Node-side)

- `run(model, extensions)` keeps #157's registry, loaded set, element list and index.
- `inline(...)`: the loop over elements as today; each `runCarrier` entry is collected with its annotation's `at`; after the loop the entries are sorted by `at` and grouped by namespace. Findings keep today's order.
- `blocks(...)`: for each block of a loaded namespace in written order, `runCarrier(registry, ns, 'block', b.text, { model, index, line: b.line })` inside `try`; a `KernelError` becomes its first finding at `b.line`; any other error becomes `{ severity: 'error', rule: 'parse', namespace: ns, tier: 'invariant', message: e.message, line: b.line }`; the findings the parser reported before throwing are lost with the throw, as FR-013 requires.
  Kernel and extension findings from a normal run keep `line` from `source.line`.
- For each loaded namespace, `buildOverlay(ns, [...inline, ...blocks])` gives `overlays[ns]` and `factSources[ns]`; its `fact-twice` findings are not returned (Q1).
- Returns `{ loaded, findings, overlays, factSources }`; `check()` reads only `loaded` and `findings`, so `lib/rules/index.js` is unchanged.
- The functions are split so each stays within CC 8.

### Keywords, completion, docs

- `KEYWORDS` entry: `{ word: 'extension', after: String.raw`[ \t]+[\w-]+[ \t]*\{`, sample: 'extension arch {\n}', declares: 'extensionBlocks' }`.
- `complete.js`: `snip('extension', 'extension  {\n}', 10)`.
- `LANGUAGE.md`: a section "Extension blocks" after "Namespaced annotations": form, top level only, the reserved namespace, how the end is found (braces only, strings and comments, the `http://x/}` and odd quote cases, a stray `)`), the `{` on the keyword's line, `extensionBlocks` output, loading with `check(model, { extensions })`, the highlighting limit; the grammar section gains `extension_block = "extension" namespace "{" text "}"   // "{" on the same line`; the `unchecked-namespace` paragraph says blocks count.

## Bench and bundle

- Before (2026-12-17, quiet machine, load 0.2): 1x parse 0.66, check 0.51, board 1.74, loop 2.10 ms; 10x parse 1.58, check 2.02, board 14.50, loop 12.71 ms; 50x parse 6.86, check 9.85, board 114.58, loop 110.51 ms; bundle 60.2 kB gzip.
- After: the same table on the same machine, alternating main and branch runs in one window; any cell more than 5% apart is re-run with many 50x repeats. Bench renames annotations into unknown names (#171), so `check` carries `unknown-annotation` work on both sides.
- `site/eventline.js` gzip: 60,218 before; the prototype measured 60,558. The PR and the bundle row of `PERFORMANCE-STANDARDS.md` record the measured after.

## Test strategy

- Test first, one test per acceptance scenario and edge case, every message asserted verbatim.
- Parse: text with `//`, block comments, strings holding `}`, a blank line, `\r\n`; `line` and `endLine`; an empty block; several blocks in order; hyphenated namespaces; a stray `)`, `]` and `(`; `http://x/}`; an odd `"`; `{` on the next line stays `Unexpected "extension"`; a `scenario` after a block.
- Keyword rows: one test per row of the issue's table; `keywords.test.js` covers the parser, highlighter, docs grammar, recognizer and completion.
- Errors: context, `Arch` and `1arch`, `eventline`, unclosed; a context block holding `note 1) a/*b` reports the context error.
- Comment scanner: block comments inside and after a block with stray brackets; `extension:` as a context attribute is unchanged.
- `balanced()`: the existing parser, block comment and namespaced annotation tests pass unchanged; `parse -f json` of every example equals main.
- Rules: blocks only, annotations only (message unchanged), both, the earliest line, loaded namespace not reported.
- Extensions with the kernel's example: a clean block and its overlay (statement and fact, source lines inside the block); a bad line; an unknown element; two blocks in order; inline and block facts in one overlay in written order, including two elements' annotations; a copy with no block parser, one that returns a non-list, one that throws after reporting; another namespace's block still read; `workshop` keeps errors.
- Unchanged: guarantee goldens, `api.test.js`, `site.test.js` (kernel messages absent, budget).

## Notes for #159 to #161

- #159: `run()` already returns `overlays` and `factSources` per loaded namespace from inline annotations and blocks; sidecars append their entries after blocks before `buildOverlay`, and `load()` returns them. `runCarrier` gets `file` there, which is when `fact-twice` can be reported. The name `sources` is left for the source map; `createSourceMap` maps joined `.dsl` lines, and a block's lines map like any other `.dsl` line.
- #160: block findings already carry `namespace` and `tier`; #160 generalises that to every finding.
- #161: nothing here enters the bundle beyond the parser, scanner, keyword and rule changes; the stub boundary is unchanged.
- The highlighter and docs grammar colouring block lines as eventline is a follow-up; a fix needs a multi-line state the line-based highlighters do not have.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|---|---|---|
| A non-enumerable `at` on namespaced entries | the spec orders inline facts as written, across elements | sorting by `line` alone is wrong for two elements on one line; a public column field changes JSON output |
