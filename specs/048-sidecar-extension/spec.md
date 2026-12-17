# Feature Specification: Sidecar files, `--extension` and a source map

**Feature Directory**: `specs/048-sidecar-extension`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #159 (https://github.com/bytesbybrandon/eventline/issues/159): Sidecar files, extension loading on the command line, and a source map. A sidecar holds one namespace's text for a model (`shop.arch` beside `shop.dsl`; every `*.arch` in a folder model), read only for loaded namespaces and parsed by the extension's sidecar parser into that namespace's overlay. Every command that takes a model takes a repeatable `--extension <module>`, resolved from the current directory and loaded through the kernel registry. `folder.load(target, { extensions })` returns `overlays` and a `sources` source map; every `validate` finding on a file or folder model carries `source: { file, line, endLine }`. A Node-only entry, `eventline-axi/node`, exports `load`; the browser bundle does not change."

## Reproduction on main (2026-12-16, eventline-axi 1.22.0)

- `validate model/ --extension ./x.js` stops with `error: unknown option '--extension'`; no command takes it.
- A folder holding `a.dsl`, `b.dsl` and `shop.example` reads only the two `.dsl` files; `files()` in `products/eventline/lib/folder.js` keeps names ending in `.dsl` that do not start with a dot, sorted.
- In that folder, with `b.dsl` holding a blank line and then a read model on lines 2 and 3, `validate -p eventmodeling -f json` reports `unsourced-view-field` with `file: "b.dsl"`, `line: 2` (the file's numbering), `endLine: 5` and `subject: { line: 4, endLine: 5 }` (the joined text's numbering).
- `validate` gets a line locator only when the folder has more than one `.dsl` file, so a single file or a one-file folder has no `file` on its findings.
- `load(target)` returns `{ model, text, files, locate }`; `products/eventline/package.json` exports only `.` (`lib/index.js`) and `./package.json`, so `load` is not reachable from outside the package.
- `run()` in `lib/rules/extensions.js` (#157, #158) returns `{ loaded, findings, overlays, factSources }` from inline annotations and blocks; it calls `runCarrier` without a `file`, so entry sources hold joined-text lines and no file, and `buildOverlay`'s `fact-twice` findings are dropped.
- The kernel's example extension (`@productline/kernel/example`) has a sidecar parser that reads the same lines as its block parser: `owner <reference> <team>` and `note <text>`.
- `site/eventline.js` is 60,547 bytes gzip against the 64,000-byte budget.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Keep another team's facts in their own file (Priority: P1)

An operations team keeps its sizing for `shop.dsl` in `shop.arch` beside it, and for a folder model in `ops.arch` inside the folder.
With the `arch` extension loaded, each sidecar goes to the extension's sidecar parser, and its facts join the `arch` overlay with the inline annotations and blocks.

**Why this priority**: it is the reason for the issue; a team edits its own file without touching the domain model's text.

**Independent Test**: load a single-file model with a sidecar and a folder model with two sidecars through `load(target, { extensions: [example] })` and compare the overlay.

**Acceptance Scenarios**:

1. **Given** `shop.dsl` with `@example.owner(team-a)` on one command and an `extension example { ... }` block holding `note from-block`, and `shop.example` holding `owner otherCommand team-b`, **When** loaded with the example extension, **Then** `overlays.example` holds the facts of all three carriers, inline first, then blocks, then the sidecar, and the sidecar fact's source is `{ file: 'shop.example', line: 1, endLine: 1 }`.
2. **Given** a folder with `orders.dsl`, `payments.dsl`, `b.example` and `a.example`, **When** loaded with the example extension, **Then** `a.example` is read before `b.example`, after every block, and both join `overlays.example`.
3. **Given** a folder with `.hidden.example` and `sub/c.example`, **When** loaded, **Then** neither is read.
4. **Given** `shop.example` beside `shop.dsl` and no extension loaded, or only another extension loaded, **When** loaded, **Then** the sidecar is not read and `overlays` has no `example` key.
5. **Given** `load(target)` with no options, **When** called, **Then** it returns `model`, `text`, `files` and `locate` exactly as today, plus `overlays: {}` and `sources`.

---

### User Story 2 - Be told exactly where a sidecar is wrong (Priority: P1)

A sidecar line the extension cannot read, or one naming an element that does not exist, is reported by `validate` with the sidecar's name and its own line.

**Why this priority**: an error that points at the joined text, or at a `.dsl` file, cannot be found.

**Independent Test**: validate models whose sidecars hold bad lines and compare the findings.

**Acceptance Scenarios**:

1. **Given** `ops.example` with a bad statement on line 4, **When** `validate model/ --extension @productline/kernel/example` runs, **Then** one error says the extension's message, and the text output names `ops.example:4`.
2. **Given** a sidecar line naming an element that does not exist, **When** validated, **Then** the kernel's reference error names the sidecar and that line.
3. **Given** the same element fact written once inline and once in a sidecar, **When** validated, **Then** the kernel's `fact-twice` error names both places as `file:line` in each file's own numbering.
4. **Given** a loaded extension with no sidecar parser and a sidecar for it, a sidecar parser that returns no list, or one that throws, **When** validated, **Then** each is one error for that sidecar at its line 1, as #158 reports a block, and every other sidecar and block is still read.

---

### User Story 3 - Load extensions from the command line (Priority: P1)

A modeler runs `eventline-axi validate shop/ --extension ./extensions/arch.js`, or names an installed package, and gets the extension's findings without writing code.

**Why this priority**: without it #157 and #158 can only be checked through the API.

**Independent Test**: run the CLI with the example extension by package name and by path, and with the two failing modules.

**Acceptance Scenarios**:

1. **Given** `--extension @productline/kernel/example` or `--extension ./path/to/example.js`, **When** `validate` runs from a directory where that name or path resolves, **Then** the extension is loaded and its annotations, blocks and sidecars are checked.
2. **Given** `--extension` twice, **When** run, **Then** both extensions are loaded.
3. **Given** `--extension ./nope.js` that does not exist, **When** any model command runs, **Then** it stops with `error: Cannot load extension ./nope.js: module not found` and exit code 1.
4. **Given** a module that exports something that is not an extension definition, **When** run, **Then** it stops with `error: ./x.js does not export an extension definition` and exit code 1.
5. **Given** an extension whose `requires` names a namespace that is not loaded, or an eventline version out of range, **When** run, **Then** it stops with the registry's message and exit code 1.
6. **Given** no `--extension`, **When** any command runs, **Then** it reads the same files and prints the same output as today, except that `validate -f json` findings gain `source`.

---

### User Story 4 - Find every finding in its file (Priority: P1)

A tool reading `validate -f json` on a folder model goes to `source.file`, `source.line` and `source.endLine` and lands on the statement, in the second file as in the first, for a statement spanning several lines.

**Why this priority**: today only `line` is converted, so `endLine` and `subject` point at the wrong place in every file but the first.

**Independent Test**: validate a two-file folder with a multi-line statement in the second file and compare `source`.

**Acceptance Scenarios**:

1. **Given** the reproduction folder above, **When** `validate -p eventmodeling -f json` runs, **Then** the `unsourced-view-field` finding has `source: { file: 'b.dsl', line: 2, endLine: 3 }`, and `file`, `line`, `endLine` and `subject` keep today's values.
2. **Given** a single-file model, **When** `validate -f json` runs, **Then** every finding with a line has `source` naming that file, and `line`, `endLine` and `subject` are unchanged.
3. **Given** a finding with no line, such as the model-wide `boundaries` note, **When** validated, **Then** it has no `source`.
4. **Given** a finding at a line inside an extension block, **When** validated, **Then** its `source` names the `.dsl` file holding the block and the line inside that file.

---

### User Story 5 - Load a model from code (Priority: P2)

A tool author writes `require('eventline-axi/node').load('shop/', { extensions: [arch] })` and gets the model, its overlays and its source map.

**Why this priority**: the overlays exist for tools; the CLI is only one of them.

**Independent Test**: require the new entry from outside the package and check its exports and the pure entry's.

**Acceptance Scenarios**:

1. **Given** `require('eventline-axi/node')`, **When** read, **Then** it exports `load`.
2. **Given** `require('eventline-axi')`, **When** read, **Then** it does not export `load`, and `site/eventline.js` is byte-identical to main after `node scripts/build-site.js`.
3. **Given** `load()`'s `sources`, **When** `sources.locate('model', line, endLine)` is called for a joined-text line, or `sources.locate('ops.example', line)` for a sidecar line, **Then** it returns `{ file, line, endLine }` in that file's own numbering.

---

### Edge Cases

- A sidecar of a single-file model is the model's file name with its last extension replaced by the namespace: `shop.dsl` gives `shop.arch`, `shop.v2.dsl` gives `shop.v2.arch`, and a model file with no extension, `shop`, gives `shop.arch` [NEEDS CLARIFICATION: Q3, name collisions].
- A single-file model named `shop.example` with the example extension loaded would be its own sidecar; it is not read as one [NEEDS CLARIFICATION: Q3].
- An extension in the namespace `dsl` would claim the model's own files as sidecars; for it no sidecar is read [NEEDS CLARIFICATION: Q3].
- A sidecar holding nothing, or only blank lines, still goes to the parser, which returns no entries.
- A sidecar's `\r\n` and `\r` line endings become `\n` before it is parsed, as a `.dsl` file's do.
- A sidecar of a namespace that is not loaded is not read, so it never counts toward `unchecked-namespace`; that note keeps counting annotations and blocks only.
- A folder with sidecars and no `.dsl` file is still `No .dsl files in <folder>`.
- A sidecar that cannot be read (permissions) stops the command with the file system's error, as an unreadable `.dsl` file does today.
- A module that is found but throws while loading stops the command with `error: Cannot load extension <module>: <its message>`.
- `--extension` names are resolved from the current directory, not from the model's folder, so `./extensions/arch.js` means the same file whichever model is named.
- The `rules` command takes no model and does not take `--extension`; listing a loaded extension's rules is #160.
- A sidecar finding has no line in the joined text, so its `line`, `endLine` and `subject` are `null` and only `source` places it; the issue's "sidecar lines are not in the joined text, so they are addressed only through `sources`".
- `check(model, { extensions })` on a model from `parse()` has no files, so it reads no sidecar, its findings have no `source`, and `fact-twice` stays unreported, as today.

## Clarifications

### Session 2026-12-16

Open questions for the owner, each with options and a recommendation first:

- Q1: How do sidecar text and file names reach `check`, which `validate` runs, while `site/eventline.js` stays unchanged in size (the issue's acceptance criterion) and `load()` returns only the issue's fields? [NEEDS CLARIFICATION]
  - **A (recommended)**: `load()` records the sidecars it read and its source map against the model object it returns, in a `WeakMap` inside `lib/rules/extensions.js` (the module the site build stubs). `check(model, { extensions })` on a model `load()` returned then reads those sidecars and reports `fact-twice` with file names; nothing reachable from `lib/index.js` changes, so the bundle is byte-identical, and `check`'s signature is unchanged.
  - B: `check` gains `sidecars` and `sources` options and `load()` returns a `sidecars` field; explicit, but `lib/rules/index.js` changes, so the bundle grows by some bytes and the "unchanged" criterion fails.
  - C: `load()` returns the carrier `findings` and `validate` merges them with `check`'s; API callers of `check` never see sidecar findings, and the inline and block findings must be removed from one side to avoid duplicates.
- Q2: Does a sidecar the extension cannot parse stop commands other than `validate`? [NEEDS CLARIFICATION]
  - **A (recommended)**: no. Every model command loads the extensions and reads the sidecars, so a bad module or a registry error stops it, but carrier findings (sidecar, block and annotation alike) are reported only by `validate`, as #157 and #158 report annotation and block errors as findings, not parse failures; the other commands print as today.
  - B: a sidecar parse error stops every command, as a `.dsl` parse error does; blocks and annotations stay findings, so the three carriers behave differently.
- Q3: Name collisions for sidecars. [NEEDS CLARIFICATION]
  - **A (recommended)**: a model file with no extension gives `<name>.<ns>`; a single-file model is never its own sidecar; a namespace called `dsl` has no sidecars, since `*.dsl` files are the model.
  - B: the same, but an extension in the namespace `dsl` stops the command with an error naming the clash.
- Q4: What counts as "not an extension" for `--extension`? `defineExtension` leaves no mark on its result. [NEEDS CLARIFICATION]
  - **A (recommended)**: the module's export, or its `default` export when it has one (an ES module loaded with `require`), must be an object with a string `namespace`; anything else is `<module> does not export an extension definition`. An object with a namespace that `defineExtension` rejects stops with the registry's message, which names what is wrong.
  - B: only `module.exports` counts, with no `default` fallback.

Calls drafted from the issue text, accepted unless the owner objects:

- The new entry is `eventline-axi/node`, file `lib/node.js`, exporting `load` only.
- `sources` is the kernel's `createSourceMap()`, with origin `model` for the joined `.dsl` text and each sidecar's file name as that sidecar's origin, the convention in the kernel's source map tests.
- `validate`'s text output prints `file:line` from `source` when the model read more than one file, sidecars counted, and the plain line otherwise, so a single file without sidecars prints as today.
- The existing `file` field and the rewritten `line` of a folder model with several `.dsl` files stay exactly as today; `source` is added beside them.

## Requirements *(mandatory)*

### Functional Requirements

#### Sidecars

- **FR-001**: For a single-file model, the sidecar of a loaded namespace `ns` MUST be the file in the model's folder named as the model's file with its last extension replaced by `ns` (Q3 for the edge cases).
- **FR-002**: For a folder model, every file directly in the folder whose name ends in `.<ns>` and does not start with a dot MUST be a sidecar of `ns`, sorted by name with the comparison `files()` uses; subfolders are not read.
- **FR-003**: Sidecars MUST be read only for namespaces loaded through `extensions`; any other file stays ignored, as today.
- **FR-004**: Each sidecar's text, with line endings turned into `\n`, MUST go to `runCarrier(registry, ns, 'sidecar', text, { model, index, file: <sidecar name>, line: 1 })` with the registry, host and element index #157 builds, so entry and finding sources name the sidecar and its own lines.
- **FR-005**: For each loaded namespace the overlay MUST be built with `buildOverlay` from its entries in carrier order: inline annotations in written order, then blocks in written order, then sidecars in name order.
- **FR-006**: A sidecar whose extension has no sidecar parser, whose parser returns no list, or whose parser throws MUST become one error finding for that sidecar, with source line 1, exactly as #158's FR-013 words and classifies the three block cases; every other sidecar and block MUST still be read.

#### Sources and findings

- **FR-007**: `load()` MUST build `sources` with the kernel's `createSourceMap()`: for each `.dsl` file, `add('model', { line: <start in the joined text>, count: <its lines>, file: <name>, fileLine: 1 })`, and for each sidecar read, `add(<name>, { line: 1, count: <its lines>, file: <name>, fileLine: 1 })`.
- **FR-008**: When the model came from `load()` (Q1), inline and block entries MUST have their sources mapped through `sources.locate('model', line, endLine)` before `buildOverlay`, so overlay sources and `fact-twice` messages name the file and its own lines; `buildOverlay`'s `fact-twice` findings MUST then be reported as kernel errors, tier `invariant`.
- **FR-009**: A sidecar finding MUST carry `source: { file, line, endLine }` in the sidecar's numbering and `line: null`, `endLine: null`, `subject: null`, so no joined-text statement is attached to it.
- **FR-010**: `validate` on a file or folder model MUST give every finding with an integer `line` a `source` from `sources.locate('model', line, endLine)`, computed before the existing folder rewrite of `line`; a finding with no line has no `source`; a sidecar finding keeps the `source` it has.
- **FR-011**: `validate`'s existing fields MUST keep today's values: `line`, `endLine` and `subject` as today, and for a folder of several `.dsl` files the `file` field and the rewritten `line` as today.
- **FR-012**: `validate`'s text output MUST print `source.file:source.line` when the model read more than one file, sidecars counted, and the plain `line` otherwise.

#### `load()` and the Node entry

- **FR-013**: `load(target, { extensions })` MUST return `{ model, text, files, locate, overlays, sources }`: the first four unchanged, `overlays` one overlay per loaded namespace from all three carriers (`{}` without extensions), and `sources` per FR-007.
- **FR-014**: `load()` MUST load the extensions through `createRegistry` with eventline's host definition, so a load-time error (a missing requirement, a version out of range, a namespace defined twice) throws the kernel's `KernelError`.
- **FR-015**: `products/eventline/package.json` MUST export `./node` as `lib/node.js`, which exports `load`; `lib/index.js` MUST NOT export `load`.

#### Command line

- **FR-016**: Every command that takes a model (the default command, `parse`, `actors`, `commands`, `events`, `readmodels`, `boundaries`, `policies`, `triggers`, `scenarios`, `deps`, `validate`, `diagram`, `diagrams`) MUST take `--extension <module>`, repeatable, and load the model with `load(target, { extensions })`.
- **FR-017**: Each module MUST be resolved with Node's resolution from the current directory (`require.resolve(name, { paths: [process.cwd()] })`), then required.
- **FR-018**: A module that cannot be found MUST stop the command with `error: Cannot load extension <module>: module not found` and exit code 1; one that throws while loading with `error: Cannot load extension <module>: <message>`; one that does not export an extension definition (Q4) with `error: <module> does not export an extension definition`.
- **FR-019**: A `KernelError` from loading MUST stop the command with `error: <the registry's message>` and exit code 1.
- **FR-020**: `validate` MUST report carrier findings through `check(model, { profile, extensions })`; the other commands MUST print as today (Q2).
- **FR-021**: Without `--extension`, every command MUST read the same files and print the same output as today, except `validate -f json`'s `source` (FR-010).

#### Browser bundle, docs and verification

- **FR-022**: Nothing reachable from `lib/index.js` outside `lib/rules/extensions.js` (stubbed in the bundle) may change, so `site/eventline.js` is byte-identical to main after `node scripts/build-site.js` (Q1).
- **FR-023**: `EVENTLINE-AXI.md` MUST document `--extension`, sidecars (naming, order, only loaded namespaces), `source` on findings and `eventline-axi/node`; `docs/ARCHITECTURE.md` MUST list `lib/node.js` and say that `run()` reads sidecars and `load()` returns overlays and sources.
- **FR-024**: The PR MUST carry `node scripts/bench.js` before and after, since `lib/rules/extensions.js` is P0 by location, and state that `site/eventline.js` is unchanged.

### Key Entities

- **Sidecar**: a file holding one loaded namespace's text for a model, read by that extension's sidecar parser.
- **Source map**: the kernel's `createSourceMap()` result; origin `model` maps joined `.dsl` lines, a sidecar's name maps its own lines.
- **Source**: `{ file, line, endLine }` in a file's own numbering, on findings and overlay entries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each acceptance scenario and edge case above has a test, and each command error message is asserted verbatim.
- **SC-002**: Without `--extension`, the CLI output of every command on every file in `examples/` is identical to main, except `source` in `validate -f json`, and no guarantee golden changes.
- **SC-003**: `site/eventline.js` is byte-identical to main.
- **SC-004**: `npm test` passes, and the bench tables before and after are in the PR, with no P0 function over its budget because of this change.

## Assumptions

- A config file listing extensions, sidecars in subfolders, a sidecar shared by several single-file models and sidecars in the playground are out of scope, as the issue says.
- `findings` gaining `namespace`, `tier` and `source` from `check` itself, `--profile` lists and extension rules running are #160; here `source` is added by `validate`.
- Extension rules do not run in this issue, so a loaded extension's rules report nothing yet.

## Overlap with other open work

- #160 adds `namespace`, `tier` and `source` to every finding from `check` and makes `--profile` repeatable beside `--extension`.
- #161 registers eventline's own rule sets through the registry.
