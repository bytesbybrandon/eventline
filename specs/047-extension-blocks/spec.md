# Feature Specification: Extension blocks

**Feature Directory**: `specs/047-extension-blocks`

**Created**: 2026-12-16

**Status**: Implemented

**Input**: User description: "Issue #158 (https://github.com/bytesbybrandon/eventline/issues/158): Extension blocks: `extension ns { ... }`. A top-level statement holding a block of text another namespace owns; eventline finds the closing `}` with its own brace, string and comment rules, keeps the original inner text and its lines in `model.extensionBlocks`, hands each block of a loaded namespace to its extension's block parser through `@productline/kernel`, and counts blocks of namespaces that are not loaded in `unchecked-namespace`."

## Reproduction on main (2026-12-16, eventline-axi 1.22.0)

- `extension arch { ... }` is the parse error `Unexpected "extension". A statement starts with ...` at line 1.
- `extension -> w -> go()`, `extension { id } -> w -> go()`, `extension @planned -> w -> go()` and `extension from [V] -> w -> go()` each parse as a policy on an event called `extension`.
- `Scanner.balanced()` in `products/eventline/lib/parser.js` returns the inner text with `//` comments removed and block comments turned to spaces; `namespacedAnnotation()` (#157) already takes the text as written with `sc.orig.slice(open + 1, sc.i - 1)` after calling it.
- `lib/rules/extensions.js` (#157) loads extensions with `createRegistry` and runs `runCarrier` for each namespaced annotation of a loaded namespace; it drops the entries `runCarrier` returns, and `check` returns findings only.
- `uncheckedNamespaces()` in `lib/rules/annotations.js` counts annotations only: `not checked: arch (3 annotations); load the arch extension to check them`.
- The kernel's example extension (`@productline/kernel/example`) has a block parser: one statement per line, `owner <reference> <team>` gives the element fact `owner`, `note <text>` gives the statement `{ kind: 'note', text }`, and anything else is reported at its line.
- `site/eventline.js` is 60,218 bytes gzip against the 64,000-byte budget.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Write facts that span elements in the model file (Priority: P1)

An architect writes, at the top level of a model:

```eventline
extension arch {
  // one deployable unit for the social features
  unit Social { services: TweetFeed, UserTimeline }
}
```

eventline parses it, keeps the text between the braces exactly as written, and records it in `model.extensionBlocks` with its namespace and lines.

**Why this priority**: it is the carrier for facts that have no single element to sit on.

**Independent Test**: parse models with blocks and compare `model.extensionBlocks` and `parse -f json`.

**Acceptance Scenarios**:

1. **Given** the block above starting on line 4, **When** parsed, **Then** `model.extensionBlocks` is `[{ namespace: 'arch', text, line: 4, endLine: 7 }]`, where `text` is everything between `{` and the matching `}`, the `//` comment, spacing and line breaks included.
2. **Given** a block holding a block comment, a string holding `}`, a `//` comment holding `}` and a blank line, **When** parsed, **Then** none of those `}` closes the block, and `text` keeps each of them as written.
3. **Given** two `arch` blocks and an `example` block between them, **When** parsed, **Then** `extensionBlocks` lists all three in written order.
4. **Given** `extension arch {}`, **When** parsed, **Then** its `text` is `""` and `line` equals `endLine`.
5. **Given** a model with no block, **When** `parse -f json` runs, **Then** the output has no `extensionBlocks` key and is byte-identical to main.

---

### User Story 2 - Keep every model that parses today meaning the same (Priority: P1)

A modeler with an event called `extension` keeps the policies they have.

**Why this priority**: no valid model may change meaning.

**Independent Test**: parse each row of the issue's keyword table.

**Acceptance Scenarios**:

1. **Given** `extension -> w -> go()`, `extension { id } -> w -> go()`, `extension @planned -> w -> go()` and `extension from [View] -> w -> go()`, **When** parsed, **Then** each is a policy on an event called `extension`, as today, one test per row.
2. **Given** `extension -> go()` with the branch `--[default]--> [x-done { id }]` on the next line, **When** parsed, **Then** it is a command issued by an actor called `extension`, as today.
3. **Given** `extension arch { ... }`, **When** parsed, **Then** it is an extension block.
4. **Given** the keyword list in `lib/keywords.js`, **When** `test/keywords.test.js` runs, **Then** `extension` is on it and the parser, the playground highlighter, editor completion and the docs grammar agree on it.

---

### User Story 3 - Be stopped when a block is malformed or misplaced (Priority: P1)

A modeler writes a block inside a context, for the reserved namespace, with a namespace that is not an id, or without its closing brace.
Each is a parse error that says what to do.

**Why this priority**: a block eventline cannot delimit or place would silently swallow or misread the model around it.

**Independent Test**: parse each malformed form and compare the message and line.

**Acceptance Scenarios**:

1. **Given** `extension eventline { ... }`, **When** parsed, **Then** the parse error is `extension eventline is reserved; eventline's own statements need no block` at the block's line.
2. **Given** a block inside `context Billing { ... }`, **When** parsed, **Then** the parse error is `An extension block goes at the top level, outside any context` at the block's line.
3. **Given** `extension Arch { ... }` or `extension 1arch { ... }`, **When** parsed, **Then** the parse error is `"Arch" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters`, the message #157 gives `@Arch.op` (Q3).
4. **Given** `extension arch {` with no matching `}`, **When** parsed, **Then** the parse error is `Unclosed "{"` at the line of the opening brace, worded as every unclosed bracket is today.

---

### User Story 4 - Have a loaded extension read its blocks (Priority: P1)

A tool author passes their extension to `check(model, { extensions: [arch] })`.
Each `arch` block goes to the extension's block parser with its text and start line; the parser's errors are reported at the line inside the block, and its statements and facts carry sources that point inside the block.

**Why this priority**: without it a block is text no tool reads.

**Independent Test**: check a model with `example` blocks against the kernel's example extension.

**Acceptance Scenarios**:

1. **Given** an `example` block on lines 10 to 13 holding `note hello` on line 11 and `owner postTweet team-a` on line 12, with the example extension loaded, **When** checked, **Then** no finding is reported for the block, and the `example` overlay that the extension step returns beside its findings holds the statement `{ kind: 'note', text: 'hello' }` with source line 11 and the fact `owner` on `command:postTweet` with source line 12 (Q1).
2. **Given** a block line the extension cannot read (`own postTweet`), **When** checked, **Then** the extension's error is reported as an error at that line of the model.
3. **Given** a block line naming an element that does not exist or is ambiguous, **When** checked, **Then** the kernel's reference error is reported at that line.
4. **Given** two blocks of one namespace, **When** checked, **Then** they reach the parser in written order, each with its own start line.
5. **Given** a block for a loaded extension that has no block parser, **When** checked, **Then** one error at the block's line says `Extension <ns> has no block parser`, with rule `carrier-unsupported`, namespace `kernel` and tier `invariant`, and `check` does not throw (Q2).
6. **Given** the same model checked under `workshop`, **When** an extension or kernel error is reported for a block, **Then** it stays an error, as #157's extension findings do.
7. **Given** a block parser that returns something other than a list, **When** checked, **Then** one error at the block's line carries the kernel's message `The block parser of <ns> must return a list`, rule `carrier-unsupported`, namespace `kernel`, tier `invariant`, and `check` does not throw.
8. **Given** a block parser that throws, **When** checked, **Then** one error at the block's line carries the thrown error's message, rule `parse`, the extension's namespace and tier `invariant`, and `check` does not throw.
9. **Given** a block that fails in one of those three ways and a block of another loaded namespace, **When** checked, **Then** the other namespace's block is still read.

---

### User Story 5 - See which blocks nobody checked (Priority: P2)

A modeler opens a model with `arch` blocks in the playground, which loads no extension.
`validate` reports `not checked: arch (1 block); load the arch extension to check them`.

**Why this priority**: it tells a reader the block was kept but not verified.

**Independent Test**: check models with blocks, annotations or both, with and without the extension loaded.

**Acceptance Scenarios**:

1. **Given** one `arch` block and no extensions, **When** checked, **Then** one `unchecked-namespace` info says `not checked: arch (1 block); load the arch extension to check them` at the block's line.
2. **Given** two `@arch.*` annotations and one `arch` block, **When** checked, **Then** one note says `not checked: arch (2 annotations, 1 block); load the arch extension to check them`, at the earliest line among them.
3. **Given** an `arch` block with the `arch` extension loaded, **When** checked, **Then** no `unchecked-namespace` names `arch`.

---

### Edge Cases

- Only `{` and `}` decide where a block ends (owner decision); strings and comments are respected as `balanced()` respects them:
  - a stray `)` or `]` in the text, such as `note see 1) here`, does not end the block; it stays in `text`, and the extension's own parser reports unbalanced brackets if its syntax cares;
  - `{` and `}` inside a quoted string, a `//` comment or a block comment do not count;
  - an odd `"` starts a string that runs on to the end of the model, so the block reports `Unclosed "{"`;
  - `//` and `/*` start a comment only at the start of the text or after whitespace, an opener (`(`, `{`, `[`) or a comma, as `balanced()` reads them, so in `http://x/}` the `//` is not a comment and that `}` closes the block;
  - `lib/comments.js`, which finds block comments before the parser runs, reads a block the same way (FR-002a), so a stray `(` in a block cannot hide a later block comment and a stray `)` cannot turn into `Unclosed "/*"`.
  The language reference says so, and a test pins each.
- The `{` must be on the line of `extension <namespace>`, as the keyword rule and the line-based highlighters read it; `extension arch` with `{` on the next line is not a block and stays today's `Unexpected "extension"` error.
  So the text's first line is the block's `line`.
- A namespace in the id form with hyphens (`a--b`, `arch-`) is read whole.
- `extension kernel { ... }` parses and counts toward `unchecked-namespace`, as `@kernel.x` does under #157; no extension can claim `kernel`.
- A `scenario` right after a block has no command or read model to check and is the existing error `A scenario goes right after the command or read model it checks`, as after a `system` block.
- A block in a model with Windows line endings has its `\r\n` turned into `\n` in `text`, as `parse()` turns every line ending before reading.
- The playground highlighter and the docs grammar colour the lines inside a block as eventline, since they read line by line; this is a known limit, left to a follow-up.
- A finding at a line inside a block has `subject: null`, since a block is not a statement of the model; `endLine` is its `line`.
- The diagrams, the board and every other output ignore `extensionBlocks`.
- A block of a namespace that is not loaded is never parsed; only its count is reported.

## Clarifications

### Session 2026-12-16

Measured on a throwaway prototype of the bundle-reachable parts (the `extension` statement, the braces-only raw reader, the braces-only block reading in `lib/comments.js`, the model field and JSON key, the keyword entry and the block count in `unchecked-namespace`): `site/eventline.js` went from 60,218 to 60,558 bytes gzip (+340), leaving 3,442 bytes under the 64,000-byte budget, which the owner raised from 60,000 in #157 to leave room for 1.23's #158, #160 and #161.
The prototype passed the existing parser, block comment and namespaced annotation tests unchanged.
The extension step stays in `lib/rules/extensions.js`, which the site build replaces with its stub, so the kernel's carrier and overlay code add nothing to the bundle.

- Q1: Where do a block's statements and facts go, since `check` returns findings only and #157 drops `runCarrier`'s entries, and `buildOverlay`'s fact-twice message names a file `check` does not have? → A: `run()` in `lib/rules/extensions.js` builds one overlay per loaded namespace from its inline annotations, then its blocks, and returns `{ overlays, sources }` beside its findings; `check()` stays findings-only; tests read the overlay from `run()`, and #159's `load()` returns it; `fact-twice` is not reported by `check` until #159 gives sources a file. After review, `run()`'s per-element fact sources are named `factSources`, leaving `sources` for #159's source map (FR-012).
- Q2: What happens when a loaded extension has no block parser and the model has a block for it? → A: an error finding at the block's line with the kernel's message `Extension <ns> has no block parser`, rule `carrier-unsupported`, namespace `kernel`, tier `invariant`; `check` does not throw.
- Q3: Which message for a namespace not in the id form? → A: one message for annotations and blocks, #157's: `"<ns>" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters`.
- Owner change to the drafted edge cases: inside an extension block only `{` and `}` decide where the block ends, still respecting quoted strings and comments; a stray `)` or `]` no longer closes the block, and the extension's own parser reports unbalanced brackets in its text.
- The other drafted calls (the `{` on the keyword's line, `extension kernel` counted as unchecked, `subject: null` inside a block, the mixed `unchecked-namespace` wording) are accepted.

## Requirements *(mandatory)*

### Functional Requirements

#### Syntax and parse output

- **FR-001**: `extension <namespace> {` at the top level of a model MUST start an extension block: `extension` is a keyword only when followed by one or more spaces or tabs, a namespace word (`[A-Za-z0-9_-]+`, read whole), zero or more spaces or tabs, and `{`, all on one line, with no comment between them.
  Its `KEYWORDS` entry's `after` pattern is `` String.raw`[ \t]+[\w-]+[ \t]*\{` ``.
  Every other use of the word keeps today's meaning (User Story 2).
- **FR-002**: The block MUST end at the `}` that matches its `{`, counting only `{` and `}`; braces inside quoted strings, `//` comments and block comments do not count, with strings and comments recognised exactly as `balanced()` recognises them; `(`, `)`, `[` and `]` never affect where a block ends.
- **FR-002a**: `blockComments()` in `lib/comments.js` MUST read an extension block the same way: after the word `extension` and the FR-001 head, at the top level and in a context body alike, it reads from the `{` counting only braces, with its usual string and comment rules, so block comments inside and after a block are found exactly where the parser reads them.
  This is P0 and in the browser bundle; `test/block-comments.test.js` MUST cover a stray `)`, a stray `(` followed by a later block comment, and a block comment holding `}`, inside a block, and a block inside a context holding `note 1) a/*b`, which MUST report FR-006's context error rather than `Unclosed "/*"`.
- **FR-003**: A new scanner method MUST read a bracketed region as `balanced()` does and return the original text between the brackets, comments, spacing and line breaks kept, and for an extension block MUST count only braces (FR-002); `balanced()`'s output MUST stay unchanged for every current caller, and `namespacedAnnotation()` MUST use the new method for `raw`, with its output unchanged.
- **FR-004**: `model.extensionBlocks` MUST list every block in written order as `{ namespace, text, line, endLine }`: `text` the original text between the braces (after `parse()` turns `\r\n` and `\r` into `\n`), `line` the line of `extension`, `endLine` the line of the closing `}`.
  It is `[]` on a model with no blocks.
- **FR-005**: `parse -f json` (`Model.toJSON`) MUST include `extensionBlocks`, after `workers`, only when the list is not empty, so the output of every model without a block is unchanged and every guarantee golden stays unchanged.
- **FR-006**: At the block's line:
  - inside a context, the parse error MUST be `An extension block goes at the top level, outside any context`;
  - a namespace not in the kernel's id form MUST be the parse error `"<ns>" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters`, the message #157 gives a namespaced annotation (Q3);
  - `eventline` MUST be the parse error `extension eventline is reserved; eventline's own statements need no block`.
  The checks run in that order.
- **FR-007**: A block with no matching `}` MUST be the parse error `Unclosed "{"` at the line of the opening brace, with the scanner's usual `, found ...` ending.
- **FR-008**: `extension` MUST join `KEYWORDS` in `lib/keywords.js` with its shape, a sample and `declares: 'extensionBlocks'`, so the playground highlighter (rebuilt by `node scripts/build-site.js`), editor completion and the docs grammar recognise it and `test/keywords.test.js` covers it.

#### Checks

- **FR-008a**: eventline MUST NOT interpret the text inside a block in any way beyond finding its end: no statement, annotation, keyword or rule of eventline applies inside it, and only the namespace's block parser reads it.
- **FR-009**: `unchecked-namespace` MUST count blocks as well as annotations: one finding per namespace with any annotation or block and no loaded extension, at the earliest line among them, worded `not checked: <ns> (<counts>); load the <ns> extension to check them`, where `<counts>` is `<n> annotation[s]`, `<m> block[s]`, or both joined by `, ` (annotations first), and a count of zero is left out.
  The message of a namespace with annotations only stays as today.
  The rule's catalogue `title` and `why` MUST cover blocks as well as annotations, and `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js`.
- **FR-010**: `check(model, { extensions })` MUST hand each block of a loaded namespace, in written order, to `runCarrier(registry, ns, 'block', text, { model, index, line })` with the same registry, host definition and element index #157 builds, `line` being the block's `line`.
- **FR-011**: The kernel's and the extension's findings for a block MUST be mapped as #157's FR-013a maps annotation findings: `{ severity, rule, namespace, tier, message, line, endLine, subject }`, `line` from the finding's `source.line`, bypassing `enrich()`, the `workshop` demotion and `@accept`.
- **FR-012**: `run()` in `lib/rules/extensions.js` MUST return `{ loaded, findings, overlays, factSources }`: for each loaded namespace, `buildOverlay(ns, entries)` over the entries of its inline annotations in written order, the order the parser read them (namespaced annotations carry a line and no column, so no column field is added), then of its blocks in written order, with `source` lines in the model's numbering that point inside the block (Q1).
  `overlays` and `factSources` (the `sources` `buildOverlay` returns, the source of each element fact) are keyed by namespace; the name `sources` is left for #159's source map; `check()` keeps returning findings only, and `buildOverlay`'s `fact-twice` findings are not added to them until #159 gives sources a file.
- **FR-013**: `run()` MUST call `runCarrier` once per block and catch what it throws, so `check` never throws for a block (Q2):
  - a `KernelError` (the extension has no block parser, or its block parser returns something other than a list) MUST become one error finding per block at the block's line, with the kernel's message, rule `carrier-unsupported`, namespace `kernel` and tier `invariant`;
  - any other error thrown by the block parser MUST become one error finding at the block's line with the error's message, rule `parse`, the extension's namespace and tier `invariant`; findings the parser already reported through `ctx` before it threw are dropped, and only the thrown error is reported;
  - such a block contributes no entries, and every other block, of the same or another namespace, is still read.
  Load-time errors from `createRegistry` still throw, as under #157.
- **FR-014**: Without `extensions`, `check` MUST behave as today except that blocks count toward `unchecked-namespace`.

#### Browser bundle, docs and verification

- **FR-015**: The extension step for blocks MUST stay in `lib/rules/extensions.js`, which the site build replaces with its stub; `site/eventline.js` MUST stay within 64,000 bytes gzip (the budget the owner raised from 60,000 in #157) and MUST still contain none of the kernel's registry, carrier or overlay messages.
- **FR-016**: `docs/LANGUAGE.md` MUST document the statement (form, placement, the reserved namespace, how the closing brace is found and the edge cases above, `extensionBlocks` output), and the grammar section MUST list it; the `unchecked-namespace` paragraph of "Namespaced annotations" MUST say that blocks count too.
- **FR-017**: The PR MUST carry `node scripts/bench.js` before and after, since the parser's statement dispatch and `check` are P0, and the gzip size of `site/eventline.js` before and after.

### Key Entities

- **Extension block**: `{ namespace, text, line, endLine }` on `model.extensionBlocks`, in written order.
- **Overlay**: the kernel's `{ namespace, elements, statements }` for one loaded namespace, built from its inline annotations and blocks.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each acceptance scenario and edge case above has a test, and each parse error message is asserted verbatim.
- **SC-002**: `parse -f json` for every file in `examples/` is identical to main, and no guarantee golden changes.
- **SC-003**: `balanced()` output is unchanged for every current caller: the existing parser, block comment and namespaced annotation tests pass unchanged.
- **SC-004**: `npm test` passes; `site/eventline.js` is at most 64,000 bytes gzip, its size before and after in the PR.
- **SC-005**: The bench tables before and after are in the PR and show no P0 function over its budget because of this change.

## Assumptions

- The CLI's `--extension` option, sidecars and `load()` overlays and sources are #159; this issue delivers the API only.
- Extension rules and profiles do not run in this issue; #160 runs them.
- A block has no file name in `check`; `source.file` is set by #159 for folder models.
- The playground and the browser parse blocks and count them in `unchecked-namespace`, and never run a block parser.

## Overlap with other open work

- #159 returns the overlays this issue builds, adds sidecars as the third carrier, and maps sources to files with `createSourceMap`.
- #160 gives every finding a namespace, tier and source.
- #161 decides whether any registry code enters the browser bundle.
