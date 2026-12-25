# Feature Specification: frontline-axi, an agent-ergonomic CLI for frontline

**Feature Directory**: `specs/073-frontline-axi`

**Created**: 2026-12-25

**Status**: Draft

**Input**: The owner's decision of 2026-12-25 ("yes"): convert frontline's CLI into an AXI named `frontline-axi`, the same way archline-axi was done, ready to publish to npm under that name.
The npm name `frontline` belongs to someone else (`npm view frontline` gives version 0.0.11), and `frontline-axi` is free (`npm view frontline-axi` is a 404, checked 2026-12-25).
The old `frontline` command goes away with no backward compatibility.
The model is archline-axi: `products/archline/bin/` and its spec 013 (`products/archline/specs/013-archline-axi/`), with the release prep of PR 315.

## Summary

`frontline-axi` replaces `bin/frontline.mjs` with an AXI that reads one eventline `.dsl` file and prints frontline's view of it as TOON, JSON or text.
Like archline-axi, one package carries both the CLI and the library: the package entry stays `src/index.js`.
Every command is a thin wrapper over what `frontline()` in `src/index.js` already returns, plus one additive field (FR-005).
The engine stays pure, and the locked build contract (`specs/068-frontline/contract.md`) keeps every screen, rule and report sentence it fixes.
Only `draw` writes a file.

## What exists today

Verified on `origin/main` at `2256c37`.

- `products/frontline/package.json` is named `frontline`, version `0.0.1`, `private: true`, with `"bin": { "frontline": "bin/frontline.mjs" }`, `files` `bin` and `src`, and both dependencies pinned to the npm tarballs archline-axi pins (`eventline-axi` 1.29.0, `@productline/kernel` 0.1.2).
- `bin/frontline.mjs` takes `frontline <model.dsl> [--out <file.html>]`, prints the report of contract 1.5 and writes the wireframe to `--out` or to `<model basename>.frontline.html` in the current folder.
  It exits 0 whenever the model parses, 1 for a model that does not parse or wrong arguments (the usage line), and 74 when a file cannot be read or written.
  It has no `--version`, no `--help` and no formats.
- `frontline(text, { parse, check, file, out })` in `src/index.js` returns `model`, `overlay`, `screens`, `noScreen`, `coverage`, `findings`, `report` and `html`.
  - `screens[]` holds `name`, `stated`, `parts`, `actors` and `gaps`, and a suggested screen also holds `copy`, the `@trigger(...)` lines to paste into the model.
    A screen has no line of its own; its parts do.
  - `coverage[]` holds the five items of contract 1.5 in order, each with `id`, `entries` and `findings` (`{ message, line }`).
    Those findings are exactly what the `front` rules report through `check()`, and their wording differs from the report sentences: check 2's timer clause cites the policy's lines (`billing.dsl:33-35`) where the report cites the `from` line (`billing.dsl:34`).
  - `findings[]` is `check()`'s findings other than the five coverage rule ids, each with `severity`, `rule`, `message` and `line`.
  - The other gaps (an id input the person types, an actor with no screen, a model with no flow) exist only as sentences from `otherGaps()` in `src/report.js`, each with its citation inside the text; `frontline()` does not return them.
- `RULES` in `src/front.js` is an array of `[id, title, why, fix]`; `FRONT.rules` gives each rule's `id`, `severity` (`info`), `category` (`coverage`) and `tier` (`extension`).
- eventline's catalogue has 12 rules of severity `error`, so `check()` can return an error finding; `eventline-axi validate` exits 1 on one that is not accepted (`products/eventline/lib/commands/validate.js` line 57).
- `archline-axi` (`products/archline/bin/`) is the pattern: `archline-axi.mjs` answers `--version` from `package.json` alone, `cli.mjs` parses each command strictly with `util.parseArgs`, and `output.mjs` is the TOON encoder ported from eventline-axi's `lib/output.js`.
- `.github/workflows/publish.yml` has two archline-axi steps (the dependency pin guard and the pack-and-install smoke), each gated on `env.PKG == 'archline-axi'` with the name written out.
- References to the package or its command outside `products/frontline` and `specs/`: the root `README.md` row, the root `package-lock.json` (the `node_modules/frontline` link and the `products/frontline` entry with its bin), and `.documentation/project.json` (the README hash).
  `products/productline/README.md`, `scripts/dev.mjs` and the frontline page title in `src/html.js` name frontline the product, not the package, and stay.
  No package depends on `frontline`, on `main` or on the open branches `feat/productline-app-shell` and `feat/eventline-context-view`.
- `.github/workflows/ci.yml` names the folder `products/frontline` in its measure step and in the disclosure-guard `packages` list; the folder does not move.

## What this supersedes

- **Spec 070 FR-001**, the bin path only: `bin/frontline.mjs` becomes `bin/frontline-axi.mjs`, `bin/cli.mjs` and `bin/output.mjs`, and the package stops being private (FR-003).
- **Spec 070 FR-007**, one run that prints the report and writes the HTML: `check` prints the report and `draw` writes the HTML (FR-019, FR-021).
  The report's content and order are unchanged.
- **Spec 070's clarification on the CLI form and exit codes** (`frontline <model.dsl> [--out file.html]`, the default output name, exit 1 for wrong arguments): replaced by FR-008 to FR-014.
- **Spec 070 `contracts/frontline.md`, sections "CLI" and "Printed text for billing.dsl"**: the printed text survives as `check -f text` without the `wireframe:` line (FR-020).
- **Tests replaced**: `products/frontline/test/cli.test.js`, which spawns `bin/frontline.mjs`.
- **Contract 068**: see "Where the locked contract is touched"; no line of it changes in this feature without the owner's word.

## Where the locked contract is touched

The contract gives the team lead "names of internal modules, files, functions and CLI flags" (section 5), so the package name, the bin file and the commands are the team lead's to set.
Three places read as one CLI run, and are met as follows:

- **Decision 6 and section 7** ("a CLI that writes a static HTML wireframe and prints the coverage report"): frontline-axi still does both, as two commands, `draw` and `check`.
  The section 7 demo then reads: step 1 `frontline-axi draw billing.dsl -o billing.frontline.html` and open the file, step 3 `frontline-axi check billing.dsl -f text`.
- **Section 1.5** (the report frontline "must print"): `check -f text` prints it word for word, pinned by the existing golden (FR-020).
  TOON and JSON print the same findings as rows, in the same order, with the `front` rules' own messages (FR-019).
- **Section 3.2** (`src/` and `bin/frontline.mjs`): a file name, now `bin/frontline-axi.mjs`.
- **Section 4** ("Folder models; one `.dsl` file per run") holds: `<model>` is one `.dsl` file, and a folder is refused (FR-012).

[NEEDS CLARIFICATION: Does the split into `draw` and `check` need a dated owner note in the contract, like the note on section 3, or is it the team lead's call under section 5? See Q1.]

## How frontline-axi reads the model

- The model is one file, read with `fs.readFileSync(path, 'utf8')`, as `bin/frontline.mjs` reads it today.
  frontline-axi does not use `eventline-axi/node`'s `load`, since `load` also reads folders, which contract section 4 rules out.
- `parse` comes from `eventline-axi/parser` and `check` from `eventline-axi`, injected into `frontline(text, { parse, check, file })` with `file` the model's basename, as today.
- Every model command runs `frontline()` once and prints a part of its result; no command calls the engine twice.

## User Scenarios and Testing

### User Story 1: See a model's screens at a glance (Priority: P1)

An agent points frontline-axi at a model and learns how many screens it states and suggests and how much is unsaid, with the next commands to run.

**Independent Test**: run `frontline-axi billing.dsl`.

**Acceptance Scenarios**:

1. **Given** `billing.dsl`, **When** the agent runs `frontline-axi billing.dsl`, **Then** it prints `description`, `model`, a `counts:` object (stated screens 1, suggested screens 2, coverage 4, gaps 3, errors 0, warnings 0, infos 3), and `next_step` lines naming `screens`, `check` and `draw`, and exits 0.
2. **Given** no argument, **When** the agent runs `frontline-axi` in a folder, **Then** it lists each `.dsl` file there as `models[N]{file}`, or `models: 0 results`, with a `next_step`.
3. **Given** `--version` or `-v`, **Then** it prints the version from `package.json` and exits 0 without loading `src/` or `eventline-axi`.

### User Story 2: Read the coverage report and the gaps (Priority: P1)

**Independent Test**: `frontline-axi check billing.dsl`, then `-f text`, then on `billing-front.dsl` with line 22's code renamed.

**Acceptance Scenarios**:

1. **Given** `billing.dsl`, **When** the agent runs `check`, **Then** it prints `check: 10 finding(s) in billing.dsl` and a `findings` table with columns `kind,rule,message,line`: four `coverage` rows, three `gap` rows and three `finding` rows, in the report's order.
2. **Given** `-f text`, **Then** it prints contract 1.5's report for `billing.dsl` word for word, the `wireframe:` line excepted.
3. **Given** `billing-front.dsl` with `reject AMOUNT_INVALID` on line 22 changed to `reject AMOUNT_NOT_POSITIVE`, **Then** the table has a `stale-front-fact` row at line 21 and an `unmessaged-refusal` row for `AMOUNT_NOT_POSITIVE` at line 22 (contract demo 6.2).
4. **Given** a model with gaps and no eventline error, **Then** `check` exits 0, because the gaps are the report, not a failure.

### User Story 3: List the screens and the lines to copy (Priority: P2)

**Independent Test**: `frontline-axi screens billing.dsl`.

**Acceptance Scenarios**:

1. **Given** `billing.dsl`, **Then** it prints a `screens` table (`name,kind,used_by,parts`) with InvoicesPage stated and two suggested screens, a `copy` table (`screen,line`) with the three `@trigger(...)` lines of the suggested screens, and a `no_screen` table (`name,by,line`) with `sendReminder` and `sendInvoiceEmail`.
2. **Given** `twitter-ui.dsl`, **Then** the stated screens are the three `eventline-axi triggers` lists, and `copy` holds only the lines of screens still suggested.

### User Story 4: Write the wireframe (Priority: P1)

**Independent Test**: `frontline-axi draw billing.dsl -o billing.frontline.html`, then open it.

**Acceptance Scenarios**:

1. **Given** `-o billing.frontline.html`, **Then** it writes the same bytes `bin/frontline.mjs` writes today for that model and prints the object `draw` with `wrote` and `screens`.
2. **Given** no `-o`, **Then** it exits 2 with `error: draw needs -o <file.html>` and a `help` line, writing nothing.
3. **Given** `-o billing.dsl` (the model itself, by any path), **Then** it exits 2 before reading anything.
4. **Given** a model that does not parse, **Then** it exits 1 and writes no file.

### Edge Cases

- **A model that does not parse**: `error: <file>:<line>: <message>` on stderr, as `bin/frontline.mjs` prints it after `error: `, exit 1, no file written.
- **A missing or unreadable model**: `error: cannot read <file>: <code>`, exit 74.
- **An `-o` that cannot be written**: `error: cannot write <file>: <code>`, exit 74.
- **A folder as `<model>`**: `error: <path> is a folder; frontline-axi reads one .dsl file`, exit 2, with a `help` line pointing at the no-argument listing.
- **A malformed `@front` annotation**: `check()` reports it as rule `parse`, namespace `front`, severity `error` (probed on `billing-front.dsl` with `@front.message(nope)`), so it is a `finding` row in `check`, as today's report lists it under eventline findings, and `check` exits 1 (Q3); it is never a thrown error.
- **An eventline error finding**, such as a rule of severity `error`: counted in `errors`, printed by `check`, and `check` exits 1 in every format (Q3).
  Every other command still exits 0, since the model parsed.
- **A model with no screens, gaps or findings**: `screens: 0 results`, `copy: 0 results`, `findings: 0 results`.
- **No argument in a folder with no `.dsl` file**: `models: 0 results` and a hint to pass a path.
- **`rules`**: reads no model.

## Requirements

### Commands

| Command | Prints | Engine data used |
|---|---|---|
| `frontline-axi` | `models[N]{file}` for each `*.dsl` file in the current folder, or `models: 0 results` | none (file listing only) |
| `frontline-axi <model>` | home view: description, model, counts, `next_step` | `screens`, `coverage`, `gaps`, `findings` |
| `screens <model>` | `screens`, `copy` and `no_screen` tables | `screens`, `noScreen` |
| `check <model>` | the findings table; `-f text`: the report | `coverage`, `gaps`, `findings`, `report` |
| `draw <model> -o <file.html>` | writes the wireframe, prints `draw` | `html`, `screens` |
| `rules` | the five `front` rules | `FRONT.rules` |
| `help [<command>]` | the commands, or one command's flags | none |

### Functional Requirements

**Package and ripple**

- **FR-001**: `products/frontline` MUST stay one package, renamed from `frontline` to `frontline-axi`, carrying the CLI and the library: `main` and `exports["."]` stay `src/index.js`.
- **FR-002**: The bin MUST be `"bin": { "frontline-axi": "bin/frontline-axi.mjs" }`, and `bin/frontline.mjs` MUST be removed, with no alias.
- **FR-003**: The version MUST be `0.1.0` (Q4), `private` MUST be removed (Q6), and `files`, `homepage`, `repository`, `bugs` and the two dependency pins stay as they are.
- **FR-004**: The rename MUST reach every reference in the same change: the root `README.md` row, the root `package-lock.json` (only the hunks the rename makes), `products/frontline/README.md`, and `.documentation/project.json` through the docs-steward refresh.

**Engine**

- **FR-005**: `frontline()` MUST also return `gaps`, an array of `{ id, message, line }` for the other gaps, with ids `typed-input`, `actor-without-screen` and `no-flow` (line `null`), and the message without its citation.
  `reportText` MUST build the "Other gaps" lines from them, so `report` and `html` stay byte-identical for every fixture.
  This is the only engine change; the engine stays pure, and no other field of `frontline()`'s result changes.

**Invocation**

- **FR-006**: Every command MUST take `-f, --format toon|json|text`, TOON by default; any other value MUST exit 2 with `error: unknown format '<value>'` and a `help[1]` line listing the three.
- **FR-007**: `--version` and `-v` MUST print the version from `package.json` and exit 0 without importing `src/` or `eventline-axi`.
- **FR-008**: `--help` and `help [command]` MUST list the commands and their flags and exit 0.
- **FR-009**: Flags MUST be checked before the model is read, so a bad invocation exits 2 even when the model is also broken.
- **FR-010**: Each of these MUST exit 2, print `error: <what was wrong>` on stderr and a `help[1]` line with the valid values:
  - an unknown flag, or a flag the command does not take (only `draw` takes `-o`);
  - a flag with no value, such as `-f` last;
  - a missing required argument, `draw` without `-o` included;
  - an extra positional, such as `check a.dsl b.dsl`;
  - an `-o` that resolves to the model file.
- **FR-011**: A first argument that is not a command, is not an existing path, contains no path separator and does not end in `.dsl` MUST be an unknown command: exit 2 listing the commands.
  Any other first argument is a model path, and a missing one exits 74 (FR-013).
- **FR-012**: A `<model>` that is a folder MUST exit 2 with `error: <path> is a folder; frontline-axi reads one .dsl file` and a `help[1]` line, since contract section 4 rules out folder models.
- **FR-013**: Errors MUST map to exit codes by one rule:

  | Error | Exit | stderr |
  |---|---|---|
  | thrown with a numeric `line` (the eventline parser) | 1 | `error: <file>:<line>: <message>` |
  | `check` when any eventline finding has severity `error` (Q3) | 1 | none; the findings are on stdout |
  | a Node system error while reading the model (one with `errno` or `syscall`, `ENOENT` included) | 74 | `error: cannot read <file>: <code>` |
  | a Node system error while writing `-o` | 74 | `error: cannot write <file>: <code>` |
  | a bad invocation (FR-006, FR-010 to FR-012) | 2 | `error: ...` and `help[1]` |
  | anything else, including a throw from the engine on a model that parsed | 70 | `error: frontline-axi hit an unexpected error: <message>` |

- **FR-014**: The arguments MUST be parsed with Node's `util.parseArgs`, once the command word is known, with `strict: true` and that command's own options, every `ERR_PARSE_ARGS_*` error mapped to exit 2 with frontline-axi's own one-line message (`unknown option`, `needs a value`, `takes no value`), as archline-axi does; frontline-axi adds no dependency.

**Output**

- **FR-015**: TOON and text output MUST come from `bin/output.mjs`, a copy of archline-axi's `bin/output.mjs` (Q5), so frontline-axi prints TOON tables, objects, empty states, quoting and escapes exactly as archline-axi does, and every TOON output decodes with the reference `@toon-format/toon` decoder in strict mode.
  The JSON form is two-space indented with a final line break.
- **FR-016**: The home view and the listing MUST write their hint block as a TOON list: a blank line, `next_step[N]:`, then one `  - ` item per hint, each starting `Run \`frontline-axi ...\``.
  After an error, the hint block is `help[N]:` on stderr, in the same form.
- **FR-017**: The home view MUST print `description`, `model`, then a `counts:` object with `stated_screens`, `suggested_screens`, `coverage` (coverage findings), `gaps`, and `errors`, `warnings` and `infos` (eventline findings by severity), then `next_step`:
  - `screens` always, saying how many suggested screens have lines to copy when there are any;
  - `check` when there is any coverage finding, gap or eventline finding, with their total;
  - `draw` always, with `-o <model basename without .dsl>.frontline.html`.
  `-f json` prints `{ model, counts, next_step }`; `-f text` prints the same lines as TOON.
- **FR-018**: `screens` MUST print the `screens` table (`name,kind,used_by,parts`), where `kind` is `stated` or `suggested`, `used_by` the screen's actors joined by `, ` (empty when none), and `parts` the number of parts; then the `copy` table (`screen,line`) with every suggested screen's `copy` lines in order; then the `no_screen` table (`name,by,line`).
  `-f json` prints `{ screens, no_screen }` with the engine's screen and part fields, model objects left out.
- **FR-019**: `check` MUST print, in TOON, `check: N finding(s) in <file>`, a blank line, then the `findings` table with columns `kind,rule,message,line`:
  - `coverage` rows: each coverage item's findings, items in contract 1.5 order, `rule` the item's id;
  - `gap` rows: `gaps` in order, `rule` the gap's id;
  - `finding` rows: `findings` in `check()`'s order, `rule` the finding's rule; these are eventline's findings plus any `front` parse error, the report's "eventline findings".
  `line` is the finding's line or blank.
  `-f json` prints `{ coverage, gaps, findings }`, with `coverage` as `[{ id, findings }]`.
  It MUST exit 1 when any eventline finding has severity `error`, in every format (Q3), and 0 otherwise.
- **FR-020**: `check -f text` MUST print `report` as the engine builds it with no `out`, which is contract 1.5's text without the `wireframe:` line (Q2).
- **FR-021**: `draw` MUST write `html` to the `-o` file and print the object `draw` with `wrote` (the path as given) and `screens` (the number of screens drawn), in the chosen format; it MUST write nothing when the model does not parse.
- **FR-022**: `rules` MUST print one row per rule of `FRONT.rules`, in its order, as the `rules` table with columns `id,severity,category,title`; `-f json` prints an array of `{ id, severity, category, title, why, fix }`.
- **FR-023**: Given the same model text and arguments, every command MUST print the same output and `draw` MUST write the same bytes.

**Release prep** (Q6)

- **FR-024**: `.github/workflows/publish.yml` MUST run its pin guard and its pack-and-install smoke for a `frontline-axi@<version>` tag as it does for `archline-axi`: each step's condition widens to both names and uses `$PKG` instead of the written name, the smoke runs `frontline-axi rules` and checks `frontline-axi --version` equals the tag's version.
  The archline-axi behaviour of both steps MUST stay the same.
- **FR-025**: `.github/workflows/ci.yml` MUST gain a step `frontline-axi --version under 50 ms`, a copy of archline-axi's.
- **FR-026**: `products/frontline/README.md` MUST describe installing and running with `npx -y frontline-axi`, and say the `npx` lines work once the first manual publish is done.

## Differs from archline-axi

| Case | archline-axi | frontline-axi | Why |
|---|---|---|---|
| Model argument | a `.dsl` file or a folder | one `.dsl` file; a folder exits 2 | contract section 4 |
| Sidecar | reads `<model>.arch` | none yet | the `.front` sidecar comes in a later slice (contract decision 2, spec 070) |
| Listing | `models[N]{file,arch}`, may suggest `.` | `models[N]{file}`, never suggests `.` | no sidecar and no folder models |
| `-f text` on `check` | the encoder's text table | contract 1.5's report | the contract's wording (Q2) |
| `check` exit 1 | on a `.arch` error | on an eventline error finding | the same rule as `eventline-axi validate` (Q3) |
| Writing | `export` prints without `-o` | `draw` needs `-o` | HTML on stdout serves no agent, and the write is explicit (Q7) |
| Parse error | `error: parse failed: <message>` | `error: <file>:<line>: <message>` | keeps today's frontline form with its line |

Everything else matches archline-axi: `-f` on every command, the encoder, `next_step` and `help` lists, `util.parseArgs`, the fast `--version`, and exit codes 0, 1, 2, 70 and 74.

## Success Criteria

- **SC-001**: Goldens in `products/frontline/test/golden/cli/` pin each command's TOON output for `billing.dsl`, recorded from the real run, and `check -f text` matches the existing `test/golden/billing.txt` without its `wireframe:` line.
- **SC-002**: A `node --test` case hooks module resolution with `module.registerHooks` and shows `frontline-axi --version` and `-v` resolve neither `src/` nor `eventline-axi`; the CI step of FR-025 times the median of 5 runs and fails at 50 ms or more.
- **SC-003**: A `node --test` case runs the home view on `billing.dsl` and checks that each `next_step` command runs and exits as FR-013 says.
- **SC-004**: `draw` on each fixture writes the bytes `frontline()` returns as `html`, and the existing `report` and `html` tests pass unchanged after FR-005.
- **SC-005**: The axi-creator rubric passes, with archline-axi's two exceptions: skill freshness, since frontline-axi ships no skill, and the 10 ms fast path, replaced by SC-002.
  Each other item is a `node --test` case: `--version` and `-v`, the content-first no-argument view, TOON output, empty states, exit 2 with the valid flags, `next_step` on the home view, and running from a folder with nothing installed (SC-006).
- **SC-006**: A `node --test` case runs `npm pack`, checks the tarball holds `bin/frontline-axi.mjs`, `bin/cli.mjs`, `bin/output.mjs` and `src/`, unpacks it beside linked dependencies, and runs `rules` from another empty folder.
- **SC-007**: Every TOON output of every command on the four fixtures decodes with `@toon-format/toon` in strict mode, installed only in scratch; the pull request records the run.
  In the repository, a `node --test` case checks the same outputs with the structural checker pattern of `products/eventline/test/toon-output.test.js`, so no TOON dependency is added.

## Out of Scope

- The `.front` sidecar, folder models and reading a model through `eventline-axi/node`.
- Writing to the model file; `screens` prints the lines to copy.
- Any change to what the engine draws or reports, beyond FR-005.
- An AXI skill file.
- Running `npm publish`, `npm login` or pushing a tag; the owner's release steps go in the pull request.
- Sharing one TOON encoder between archline-axi and frontline-axi (a follow-up, Q5).
- The products page entry for frontline.

## Questions for the team lead

Each lists the recommendation first.

- **Q1 (contract)**: The split into `draw` and `check`. Recommended: the team lead's call under contract section 5, recorded here, with the section 7 demo steps read as above. Other options: a dated owner note on the contract, as on section 3; or `draw` also prints the report, so one run still does both.
- **Q2 (text format)**: Recommended: `check -f text` prints contract 1.5's report word for word. Other option: the encoder's plain text table, and the report sentences only in the HTML.
- **Q3 (check exit code)**: Recommended: exit 1 on an eventline error finding, as `eventline-axi validate` and archline-axi do; coverage findings and gaps never fail. Other option: always 0 once the model parses, as spec 070 says today.
- **Q4 (version)**: Recommended: `0.1.0`, as archline-axi took at its rename, so the first publish is `frontline-axi@0.1.0`. Other option: keep `0.0.1`.
- **Q5 (encoder)**: Recommended: a copy of archline-axi's `bin/output.mjs`, with a follow-up to share it. Other options: move it into `@productline/kernel` now, which means a kernel release before frontline-axi can publish.
- **Q6 (release prep)**: Recommended: in this lane, since it is small: drop `private`, widen the two `publish.yml` steps, the `--version` timing step and the README install line. Other option: a follow-up lane, as archline's A3 was.
- **Q7 (`draw` without `-o`)**: Recommended: exit 2, `draw` needs `-o`. Other options: print the HTML on stdout, as archline-axi's `export` does; or write `<model basename>.frontline.html` in the current folder, as today.
