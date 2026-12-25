# Feature Specification: archline-axi, an agent-ergonomic CLI for archline

**Feature Directory**: `specs/013-archline-axi`

**Created**: 2026-12-25

**Status**: Approved by the team lead on 2026-12-25 (roadmap A1), revised for the plan review on 2026-12-25 (spec 012 and ADR-0023 belong to PR 307, so this is spec 013)

**Input**: Roadmap lane A, step A1: "one short spec fixing archline-axi's commands, output, hints and exit codes, so A2 is mechanical."
Owner decisions given with the task: archline is published to npm only as an AXI named `archline-axi`, it is listed on the products page when it ships, the productline app has no AXI of its own, and the engines stay MIT.

## Summary

`archline-axi` replaces `bin/archline.mjs` with an AXI that reads an eventline model and its `.arch` sidecar and prints archline's view of them as TOON, JSON or text.
Like `eventline-axi`, one package carries both the CLI and the library: the package entry stays `src/index.js`.
Every command is a thin wrapper over a function `src/index.js` already exports; the spec adds no engine code.
The input is the pair productline exports under spec 069 FR-034: `shop.dsl` beside `shop.arch`.
A missing `.arch` means `DEFAULT_ARCH`.

## What exists today

Verified on productline `origin/main` at `9f70982` (PR 305 merged, so spec 069 and its FR-034 are on `main`); `products/archline` and eventline-axi's `lib/` and `bin/` are unchanged since `a91de08`, where the probes first ran.
Since then PR 310 added `products/productline`, which depends on `"archline": "0.0.1"` and imports from it (checked at `1d42a60`).

- `bin/archline.mjs` has four commands (`baseline`, `import-eventline`, `edit-arch`, `view`) that print JSON documents.
  It prints `code: message` on stderr and exits 1, 74 or 70 by error kind (spec 006 FR-007); it has no `--version`.
- `src/index.js` exports, among others: `createArchline`, `DOC_VERSION`, `project`, `metrics`, `MODES`, `importEventlineDsl`, `systemClock`, `uuidv7Ids`, `encodeDocument`, `decodeDocument`, `fileDocumentStore`, `parseArch`, `archReferences`, `DEFAULT_ARCH`, `RULES`, `serviceError`, `unexpectedError`.
- `DOC_VERSION` is 7 and `MODES` is `eda, request-response`.
- `RULES` is an object keyed by rule id, each with `severity`, `category`, `title`, `why` and `fix`.
  Every entry is `warn` or `info`, so an error finding can come only from the parser, as rule `parse` (tier `invariant`), which `RULES` does not hold.
- `fileDocumentStore` is used only by `bin/archline.mjs` and its contract case in `test/document-store.test.js`.
- The `arch` extension (`ARCH` in `src/domain/arch/extension.js`) is a kernel `defineExtension` with a sidecar parser, but `src/index.js` does not export it.
- `eventline-axi/node` exports `load(target, { extensions })` only.
  `load` reads a file or a folder model, and reads sidecars only for the extensions it is given.
- eventline-axi's TOON encoder is `lib/output.js` (117 lines, CommonJS), which its `exports` map does not expose.

## What this supersedes

- **Spec 007 US2 AC8** ("`bin/` calls `decodeDocument` nowhere, because documents reach it only through the file store"): archline-axi builds documents with `decodeDocument` from the model and its sidecar, and never reads a saved document.
  Its assertion in `test/ports.test.js` ("spec 007 US2 AC8") is removed.
- **`fileDocumentStore`** has no user once `bin/archline.mjs` goes, so it is removed from `src/adapters/document-store.js`, from `src/index.js` and from `test/document-store.test.js` (no backward compatibility; archline is unreleased).
  `documentStore` and `webDocumentStore` stay.
- **Spec 006 US1 and FR-007, the message format only**: errors print `error: <message>` instead of `<code>: <message>`.
  The exit codes 1, 74 and 70 by error kind are kept, and 2 is added for a bad invocation.
- **Tests replaced**: `test/cli.test.js`, the CLI checks in `test/docs.test.js` (which spawn `bin/archline.mjs` and read its commands from the README), and the `bin/archline.mjs` tier line in the root `test/measure.test.js`.
- **Docs that describe the old CLI or the file store**: the CLI sections of `README.md`, `docs/architecture/README.md` line 15 (the `bin/archline.mjs` commands), `docs/guardrails/ARCHITECTURE.md` lines 26 (documents saved only through the store, `fileDocumentStore` in the CLI) and 39 (`bin/` imports eventline only through the parser), and ADR-0013 line 17 (`fileDocumentStore` serves the CLI).
- **Constitution principle III**: it lets `bin/` import `src/index.js` and the adapters it injects, such as the eventline parser, and names the package `archline` for the app.
  It is amended (MINOR, 2.2.0 to 2.3.0) to widen what `bin/` may do: import its own `bin/` files and `eventline-axi/node`, read the model and its sidecar files, write the `export -o` file, and call `decodeDocument`; and to name the package `archline-axi`.
- **ADRs**: a new ADR-0024 records the CLI boundary (what `bin/` reads, writes and imports, and why it builds documents with `decodeDocument`); ADR-0013 and ADR-0021 get dated notes pointing at it.
  The pull request states the motivation and the principles affected, and the owner rules on the amendment at merge.

## How archline-axi reads the model and the sidecar

- The model is loaded with `eventline-axi/node`'s `load(target)` and no extensions, so a file and a folder are read exactly as eventline-axi reads them.
  Its joined `text` goes to `importEventlineDsl(text, { parse, name })`, with `parse` from `eventline-axi/parser` and `name = path.basename(path.resolve(target))`, so `.` is named after the folder.
- The sidecar follows eventline-axi's naming rule for the `arch` namespace: for `shop.dsl` it is `shop.arch` beside it; for a folder it is the `*.arch` file directly in the folder, not a dot file.
- The sidecar's text is prepared as eventline-axi's `prepare()` prepares a sidecar: `\r\n` becomes `\n`, and trailing line breaks become one.
- archline-axi reads the sidecar itself and does not read it through `load`:
  - `ARCH` is not exported from `src/index.js`, so archline-axi cannot pass it to `load` without new engine exports.
  - archline's checks need the names `archReferences(draft)` gives, which come from archline's translation of the model, and `parseArch(text, refs)` takes one text with its own line numbers.
- So the text goes to `parseArch(text, archReferences(draft))`, which gives the findings and decides whether the text is usable (`ok`).
- That one check is the gate for every command, and it agrees with `editArch`, the handler archline's app applies text through.
  `decodeDocument`'s own check passes only `ids` and the scoped names, so it is weaker: `C: InvoiceStatus (10 rps)` on the billing model is an error for `parseArch` with the model's names and for `editArch`, but `decodeDocument` accepts it (probed).
- Past the gate, the document is built with `decodeDocument(JSON.stringify({ version: DOC_VERSION, arch, source, positions: {}, history: [] }), { parse })`, where `source` is what `importEventlineDsl` returned.
  That path needs no clock or id port and gives the same document every run.

## User Scenarios and Testing

### User Story 1: See a model's architecture at a glance (Priority: P1)

An agent points archline-axi at a model and learns its style, size and findings, with the next commands to run.

**Independent Test**: run `archline-axi billing.dsl` with and without `billing.arch` beside it.

**Acceptance Scenarios**:

1. **Given** `billing.dsl` with no `billing.arch`, **When** the agent runs `archline-axi billing.dsl`, **Then** it prints the model name, `arch: (none, using the default)`, the style `eda event-sourced monolith`, counts of nodes, edges, errors, warnings and infos, and `next_step` lines that start with `draft`.
2. **Given** `billing.arch` beside it, **When** the agent runs the same command, **Then** the counts reflect the sidecar and a `next_step` line names `check` when there is any finding.
3. **Given** a `.arch` with an error, **When** the agent runs the home view, **Then** nodes and edges show `null`, the error is counted, the only `next_step` is `check`, and the exit code is 0.
4. **Given** no argument, **When** the agent runs `archline-axi`, **Then** it lists each `.dsl` file in the current folder with its sidecar, or `models: 0 results`, with a `next_step`.

### User Story 2: Start and check the architecture text (Priority: P1)

**Independent Test**: `archline-axi draft billing.dsl > billing.arch`, edit it, then `archline-axi check billing.dsl`.

**Acceptance Scenarios**:

1. **Given** a model, **When** the agent runs `draft billing.dsl`, **Then** it prints `DEFAULT_ARCH`, and with `--mode request-response` the same text with that mode.
2. **Given** `--mode rpc`, **When** the agent runs `draft`, **Then** it prints `error: unknown mode 'rpc'` with the valid modes, and exits 2.
3. **Given** a `.arch` with only warnings, **When** the agent runs `check`, **Then** it prints each finding with severity, rule, message and line, and exits 0.
4. **Given** a `.arch` with an error, **When** the agent runs `check`, **Then** it prints the findings and exits 1, in every format.
5. **Given** no finding, **When** the agent runs `check`, **Then** it prints `findings: 0 results`.

### User Story 3: Read the design (Priority: P2)

**Independent Test**: run `graph`, `metrics` and `rules` on `billing.dsl` with `billing.arch`.

**Acceptance Scenarios**:

1. **Given** a valid pair, **When** the agent runs `graph`, **Then** it prints a `nodes` table and an `edges` table from `project`.
2. **Given** a valid pair, **When** the agent runs `metrics`, **Then** it prints the object `metrics` returns.
3. **When** the agent runs `rules`, **Then** it prints one row per entry of `RULES`, without reading any model.
4. **Given** a `.arch` with an error, **When** the agent runs `graph`, `metrics` or `export`, **Then** it prints the first error on stderr with a `help` line pointing at `check`, and exits 1.

### User Story 4: Hand the design to archline's app (Priority: P2)

**Independent Test**: `archline-axi export billing.dsl -o billing.json`, then open `billing.json` with `decodeDocument`.

**Acceptance Scenarios**:

1. **Given** a valid pair, **When** the agent runs `export billing.dsl -o billing.json`, **Then** it writes `encodeDocument`'s format 7 text and prints an `export` object with `wrote` and `format`.
2. **Given** no `-o`, **When** the agent runs `export`, **Then** it prints the document on stdout, whatever `-f` says.
3. **Given** the written file, **When** `decodeDocument` opens it, **Then** it opens with the same `.arch` text, no positions and an empty timeline.

### Edge Cases

- **No `.arch`**: every command uses `DEFAULT_ARCH`, and the home view says so.
- **A folder with several `*.arch` files**: archline-axi exits 1 naming them, because `parseArch` takes one text.
- **A folder model**: read as one model, as eventline-axi reads it; hints name the export file after the model's name (`shop.json`, or the current folder's name for `.`) and redirect `draft` to `<folder>/<name>.arch`, though any one `*.arch` name works.
- **A folder with no `.dsl` file**: `load` throws a plain error, so archline-axi prints `error: No .dsl files in <folder>` and exits 1.
- **No argument versus `.`**: `archline-axi` lists each `.dsl` file in the folder as its own model, while `archline-axi .` reads them all as one model.
  The listing suggests `archline-axi .` only when the folder has several `.dsl` files and at most one `*.arch`, so it never suggests a run that is refused for several sidecars.
  It does not parse the files, so it can still suggest `.` for a folder whose files cannot be joined (two `system` blocks, say), and that run exits 1 with the parse error (C6).
- **A model that does not parse**: `error: parse failed: <message>` on stderr and exit 1, as eventline-axi prints it.
- **An `@arch` annotation the translation refuses**, such as `@arch.cache(nosuch)`: `importEventlineDsl` returns a `BusinessError`, printed as `error: <message>` with exit 1.
- **An empty model**: it translates to an empty draft, and the commands draw archline's baseline: on `DEFAULT_ARCH` that is two nodes (`API Server`, `Event Store`) and two edges, with `check` printing `findings: 0 results`.
- **A model or sidecar that cannot be read**, a missing path included: `error: cannot read <file>: <code>` and exit 74.
- **An `-o` that cannot be written**: `error: cannot write <file>: <code>` and exit 74.
- **An `-o` that is the model or its sidecar**: refused with exit 2 before anything is read, since writing it would destroy an input.
- **`.arch` names something the model lacks**: an `unknown-reference` warning in `check`; the other commands still run, since the line has no effect.
- **`.arch` names the wrong kind of element**: an error only the model's names reveal, such as `C: InvoiceStatus` (a read model on a command line), stops `graph`, `metrics` and `export` through the gate, though `decodeDocument` alone would accept it.
- **`\r\n` line endings in `.arch`**: prepared to `\n` before parsing, as eventline-axi prepares sidecars; `parseArch` also accepts them unprepared (probed).
- **The `parse` rule**: `check` can report rule `parse`, which `rules` does not list.

## Requirements

### Commands

Each row names the archline exports it calls; nothing else from archline is used.

| Command | Prints | Exports used |
|---|---|---|
| `archline-axi` | `models[N]{file,arch}` for each `*.dsl` in the current folder, or `models: 0 results` | none (file listing only) |
| `archline-axi <model>` | home view: model, arch file, style, counts, `next_step` | `importEventlineDsl`, `archReferences`, `parseArch`, `DEFAULT_ARCH`, `decodeDocument`, `DOC_VERSION`, `project` |
| `draft <model> [--mode <mode>]` | the starting `.arch` text | `importEventlineDsl`, `MODES`, `createArchline` (`initialState`, `changeStyle`), `systemClock`, `uuidv7Ids` |
| `check <model>` | `parseArch` findings | `importEventlineDsl`, `archReferences`, `parseArch`, `DEFAULT_ARCH` |
| `graph <model>` | `nodes` and `edges` tables | `importEventlineDsl`, `archReferences`, `parseArch`, `DEFAULT_ARCH`, `decodeDocument`, `DOC_VERSION`, `project` |
| `metrics <model>` | the headline numbers | `importEventlineDsl`, `archReferences`, `parseArch`, `DEFAULT_ARCH`, `decodeDocument`, `DOC_VERSION`, `metrics` |
| `rules` | every rule | `RULES` |
| `export <model> [-o <file>]` | format 7 document JSON | `importEventlineDsl`, `archReferences`, `parseArch`, `DEFAULT_ARCH`, `decodeDocument`, `DOC_VERSION`, `encodeDocument` |

`<model>` is a `.dsl` file or a folder, as for eventline-axi.
Every model command also uses `eventline-axi/node`'s `load` and `eventline-axi/parser`'s `parse`, and maps errors with `serviceError` and `unexpectedError` as `bin/archline.mjs` does today.

### Functional Requirements

**Package and ripple**

- **FR-001**: `products/archline` MUST stay one package, renamed from `archline` to `archline-axi`, carrying the CLI and the library as eventline-axi does: `main` and `exports["."]` stay `src/index.js`.
- **FR-002**: The bin MUST be `"bin": { "archline-axi": "bin/archline-axi.mjs" }`, and `bin/archline.mjs` with its four commands MUST be removed, with no alias.
- **FR-003**: The version MUST be `0.1.0` in `products/archline/package.json`, and `private` MUST stay `true` until A3.
- **FR-004**: The rename MUST reach every dependent in the same change: `app/package.json` (the dependency becomes `"archline-axi": "0.1.0"`), the imports in `app/src/lib/engine.ts`, `app/src/lib/archline.ts` and `app/e2e/save-and-share.spec.ts`, the `declare module` in `app/src/types/archline.d.ts`, `products/productline/package.json` (the dependency becomes `"archline-axi": "0.1.0"`) and every import from `archline` in `products/productline/src/` and `products/productline/test/`, and the root `package-lock.json` (only the five hunks the rename makes).
  Both import guards MUST keep working under the new name: `engineOnly` in `app/eslint.config.js` restricts `archline-axi`, and the `appProblems` check in `test/dependencies.test.js` refuses `archline-axi/...` subpaths, with its fixtures renamed and a test that a view importing `archline-axi` is refused.
  The constitution amendment and the ADRs follow "What this supersedes".
- **FR-005**: The superseded tests, store and docs listed under "What this supersedes" MUST be removed or replaced in the same change.

**Invocation**

- **FR-006**: Every command MUST take `-f, --format toon|json|text`, TOON by default; any other value MUST exit 2 with `error: unknown format '<value>'` and a `help[1]` line listing the three.
- **FR-007**: `--version` and `-v` MUST print the version from `package.json` and exit 0 without importing `src/` or `eventline-axi`.
- **FR-008**: `--help` and `help [command]` MUST list the commands and their flags and exit 0.
- **FR-009**: Flags MUST be checked before any model is read, so a bad invocation exits 2 even when the model is also broken.
- **FR-010**: Each of these MUST exit 2, print `error: <what was wrong>` on stderr and a `help[1]` line with the valid values:
  - an unknown flag, or a flag the command does not take;
  - a flag with no value, such as `-f` last;
  - a missing required argument;
  - an extra positional, such as `graph a.dsl b.dsl`;
  - an unknown `--mode` (one not in `MODES`);
  - an `-o` that resolves to the model file, a file of a folder model, or its sidecar.
- **FR-011**: A first argument that is not a command, is not an existing path, contains no path separator and does not end in `.dsl` MUST be an unknown command: exit 2 listing the commands.
  Any other first argument is a model path, and a missing one exits 74 (FR-012).
- **FR-012**: Errors MUST map to exit codes by one rule:

  | Error | Exit | stderr |
  |---|---|---|
  | thrown with a numeric `line` (the eventline parser) | 1 | `error: parse failed: <message>` |
  | a Node system error while reading (one with `errno` or `syscall`, `ENOENT` included) | 74 | `error: cannot read <file>: <code>` |
  | a Node system error while writing `-o` | 74 | `error: cannot write <file>: <code>` |
  | `load`'s `No .dsl files in <folder>` | 1 | `error: No .dsl files in <folder>` |
  | `BusinessError` from `importEventlineDsl`, `@arch` annotations included | 1 | `error: <message>` |
  | the gate fails (`parseArch(...).ok` is false) where a document is needed | 1 | `error: line <n>: <message>` and `help[1]` pointing at `check` |
  | several `*.arch` in a folder | 1 | `error: <folder> has <n> .arch files (<names>); keep one` |
  | a bad invocation (FR-006, FR-010, FR-011) | 2 | `error: ...` and `help[1]` |
  | anything else, including an `ERR_*` code with no `errno` or `syscall`, and `decodeDocument` or `project` failing after the gate passed | 70 | `error: archline hit an unexpected error: <message>` |

- **FR-013**: The arguments MUST be parsed with Node's `util.parseArgs`, so archline-axi adds no dependency beyond its two pins: once the command word is known, with `strict: true` and that command's own options, every `ERR_PARSE_ARGS_*` error mapped to exit 2 with archline-axi's own one-line message (`unknown option`, `needs a value`, `takes no value`); with positionals allowed, `ERR_PARSE_ARGS_UNKNOWN_OPTION` and `ERR_PARSE_ARGS_INVALID_OPTION_VALUE` are the only two it throws.

**Output**

- **FR-014**: TOON and text output MUST come from an ESM port of eventline-axi's `lib/output.js`, kept at `bin/output.mjs`, printing what that file prints with the two changes below:
  - TOON tables: `name[N]{col,col}:`, then one line per row indented two spaces, cells quoted by the TOON rules, and `name: 0 results` for an empty table;
  - first change from `lib/output.js`, which CSV-quotes only a comma, a quote or a line break and doubles quotes: a string is quoted when TOON would read it as another value or split it (empty, leading or trailing space, `true`, `false`, `null`, a number, a leading `-`, or a `,`, `:`, `"`, `\`, bracket, brace or control character), with `\\`, `\"`, `\n`, `\r` and `\t` escapes, so every TOON output decodes with the reference `@toon-format/toon` decoder (rubric item 3, C1);
  - TOON objects: `name:`, then one `  key: value` line per key, the value quoted by the same rules;
  - text tables: `name:`, then one `col: value, col: value` line per row with no indent, and `name: (empty)` for an empty table;
  - second change: in text, a `null` or `undefined` value prints as nothing, as TOON tables print it, where `lib/output.js` prints `null` or `undefined`; TOON objects keep printing `null`, as `lib/output.js` does;
  - text objects: `name:`, then one `key: value, key: value` line;
  - JSON: two-space indented, with a final line break.
- **FR-015**: The home view and the folder listing MUST write their hint block as a TOON list: a blank line, `next_step[N]:`, then one `  - ` item per hint, each starting `Run \`archline-axi ...\`` and quoted by FR-014's rules.
  After an error, the hint block is `help[N]:` on stderr, in the same form.
  eventline-axi's `help[N]:` lines carry no `- `, which a TOON decoder refuses, so archline-axi differs here (C1).
- **FR-016**: The home view MUST print `description`, `model`, `arch`, `style`, then a `counts:` TOON object (nodes, edges, errors, warnings, infos), then `next_step`; the first four lines are `key: value` lines quoted by FR-014's rules.
  Its lines depend on the state: `draft` when there is no sidecar, `check` when there is a finding, and `graph`, `metrics` and `export` when the gate passes.
  `style` is `parseArch`'s fields, which keep the defaults for any style word that failed.
  When the gate fails, nodes and edges print `null`, as in JSON.
- **FR-017**: `-f json` on the home view MUST print `{ model, arch, style, counts, findings }`, with `counts.nodes` and `counts.edges` `null` when the gate fails, and `findings` the full `parseArch` diagnostics; `-f text` prints the same lines as TOON.
- **FR-018**: `draft` MUST print `changeStyle(initialState(), mode).value.arch` for `--mode` (default `eda`), MUST check that the model translates, and MUST NOT write a file.
  TOON and text print the text as it is, ready to redirect; `-f json` prints `{ "arch": "<text>" }`.
- **FR-019**: `check` MUST print, in TOON and text, `check: N finding(s) in <arch file or (none, using the default)>`, a blank line, then the `findings` table with columns `severity,rule,message,line`, where `line` is `source.line` or blank.
  `-f json` prints the diagnostics array unchanged, with no header.
  It MUST exit 1 when any finding is an error, in every format.
- **FR-020**: `graph` MUST print the `nodes` table (`id,role,label,detail`), a blank line, then the `edges` table (`from,to,label`), from `project(doc)`; `-f json` prints `{ nodes, edges }` with every field.
- **FR-021**: `metrics` MUST print `metrics(doc)` as the object `metrics`.
- **FR-022**: `rules` MUST print one row per entry of `RULES`, in its order, as the `rules` table with columns `id,severity,category,title`, the id being the entry's key; `-f json` prints an array of `{ id, severity, category, title, why, fix }`.
- **FR-023**: `export` MUST print `encodeDocument(doc)` and a line break to stdout in every format.
  The listing's JSON is `{ models, next_step }`, and its text form prints the same lines as TOON.
  With `-o <file>` it writes that text to the file and prints the object `export` with `wrote` and `format` in the chosen format.
- **FR-024**: Every command that needs a document MUST pass the gate first (FR-012), then build the document through `decodeDocument` as described above, so a run gives the same output every time, with no generated ids or timestamps.

## Differs from eventline-axi

eventline-axi was observed on `origin/main` against `billing.dsl`.
Where it and the axi-creator rubric disagree, archline-axi follows the rubric (Clarification C1); a follow-up brings eventline-axi in line later.

| Case | eventline-axi 1.29.0 | archline-axi | Why |
|---|---|---|---|
| Unknown flag | `error: unknown option '--bogus'`, exit 1 | `error: ...` with the valid flags, exit 2 | the rubric's structured errors (C1) |
| `-f yaml` | falls back to TOON, exit 0 | exit 2, listing `toon, json, text` | an agent must learn its mistake, not get a format it did not ask for (C1) |
| No argument | `error: no DSL file loaded`, exit 0 | lists the folder's models, exit 0 | the rubric's content-first home view (C1, C5) |
| Missing file | `error: file not found`, exit 1 | `error: cannot read ...`, exit 74 | archline's typed errors: a file the system cannot read is a service failure (constitution IV, spec 006) |
| Hints | `help[N]:` block | `next_step[N]:` on the home view and listing, `help[N]:` after an error, both TOON lists | the rubric's next-step disclosure and TOON output (C1) |
| Quoting | CSV quoting, doubled quotes | TOON quoting and escapes; `counts:` an object | output a TOON decoder reads (rubric item 3, C1) |
| Several `*.arch` in a folder | reads every one, in name order, into one overlay | refuses with exit 1 | `parseArch` takes one text with one set of line numbers (C2) |
| Argument parsing | `commander` | `util.parseArgs` | no new dependency (constitution VI pins only two) |

Everything else matches eventline-axi: the encoder's shapes, `-f` on every command, folder models, the sidecar name for a file model, sidecar preparation, and stderr for errors.

## Success Criteria

- **SC-001**: Each command prints the walkthrough's output for `billing.dsl`, with and without the walkthrough's `billing.arch`, checked against goldens in `test/fixtures/cli/golden/`.
  The goldens are recorded in A2 from the real run, since PR 307 may change replica numbers before then; the walkthrough fixes their shape, not their numbers.
- **SC-002**: A `node --test` case hooks module resolution with `module.registerHooks` and shows `archline-axi --version` and `-v` resolve neither `src/` nor `eventline-axi`; that test is the gate.
  A separate CI step times the median of 5 runs and fails above 50 ms.
- **SC-003**: A `node --test` case runs the home view on a fixture with one finding and checks that its `next_step` lines name `check`, `graph`, `metrics` and `export` with the fixture's path, and that each named command exits as FR-012 says.
- **SC-004**: A `node --test` case opens `export`'s output with `decodeDocument` and runs `project` on it, getting the same nodes and edges as `graph`.
- **SC-005**: The axi-creator verification rubric passes, with two exceptions: skill freshness, since archline-axi ships no skill, and the 10 ms fast path, which no Node process meets, replaced by SC-002.
  Each other item is a `node --test` case: `--version` and `-v`, the content-first no-argument view, TOON output, empty states (`name: 0 results` satisfies the rubric's "0 items found"), exit 2 with the valid flags, `next_step` on the home view, and running from a folder with nothing installed (SC-006).
- **SC-006**: A `node --test` case named `SC-006: the packed package runs from an empty folder` runs `npm pack`, asserts the tarball holds `bin/archline-axi.mjs`, `bin/cli.mjs` and `bin/output.mjs`, unpacks it with `products/archline/node_modules` and the root `node_modules` linked beside it, and runs its `bin/archline-axi.mjs rules` from another empty folder, which prints one row per entry of `RULES` (the registry run with `npx -y` is A3's).

## Out of Scope

- Reading a saved app document back (`edit-arch --state` and `view <doc.json>` today), dropped on purpose (C7).
- Writing `.arch` text from flags (the `createArchline` handlers other than `changeStyle`), such as `set-cache` or `scale`.
- `--persistence` and `--topology` on `draft`; the text is edited instead.
- Drawing diagrams (SVG, Mermaid); archline's diagram is the app's.
- An AXI for the productline app.
- Publishing, `npx -y` from the registry, the npm name check and the products page (A3).
- New exports from `src/index.js`, including `ARCH`.
- Reading `.arch` through `eventline-axi/node`.
- Bringing eventline-axi in line with the rubric (a follow-up).

## Clarifications

### Session 2026-12-25 (team lead)

- Q: Where eventline-axi and the AXI rubric disagree, which wins? → A: The rubric; eventline-axi gets a follow-up later (C1).
- Q: What happens to a folder with several `*.arch` files? → A: It is refused with exit 1, naming them (C2).
- Q: Where does the TOON encoder come from? → A: eventline-axi's `lib/output.js`, copied as an ESM port under `bin/`, and the FRs describe what it actually prints (C3).
- Q: Does `draft` keep its `<model>` argument? → A: Yes (C4).
- Q: What does archline-axi list with no argument? → A: Each `.dsl` file as its own model; `archline-axi .` joins them into one (C5).
- Q: May the listing suggest `.` for a folder whose files cannot be joined? → A: Yes; it does not parse the files, and that run exits 1 with the parse error (C6).
- Q: Does archline-axi read a saved app document back, as `edit-arch --state` and `view` do today? → A: No, dropped on purpose; the model and its sidecar are the input, and the app opens `export`'s output (C7).

No question is open.
