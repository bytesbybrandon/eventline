# Feature Specification: One slice per command

**Feature Directory**: `specs/008-command-slices`

**Created**: 2026-12-22

**Status**: Reviewed (owner delegated approval to an independent reviewer; three rounds, last defect style only and fixed; verdicts in [review.md](./review.md))

**Input**: User description: "Issue #237 (https://github.com/bytesbybrandon/productline/issues/237): archline: one slice per command."
`decide` in `src/domain/decider.js` is one switch over all eleven commands, at cyclomatic complexity 30 and CRAP 30.0, the hard ceiling of PERFORMANCE-STANDARDS.md and almost four times the P0 target of 8.
The shared architecture guide (Use-Case Granularity) asks that each command keep its decision and its Given/When/Then scenarios together, named after the command.
Three commands already decide in their own function (`decideScale`, `decideGroup`, `decideEdit`); this feature gives every command its own slice and turns `decide` into a small dispatcher, with behavior unchanged byte for byte.

## Slices

Each command's decision moves, with its code unchanged, into one file under `src/domain/commands/`, named after the command in kebab case, and its scenarios move into the file of the same name under `test/commands/`.

| Command | Slice | Decision | Event it owns | Scenarios |
|---|---|---|---|---|
| RecordRequirement | `record-requirement.js` | `decideRecordRequirement` | none (the requirement's own name) | `record-requirement.test.js` |
| ImportDraft | `import-draft.js` | `decideImportDraft` | `DRAFT_IMPORTED` | `import-draft.test.js` |
| UpdateModel | `update-model.js` | `decideUpdateModel` | `MODEL_UPDATED` | `update-model.test.js` |
| ChangeStyle | `change-style.js` | `decideChangeStyle` | `STYLE_CHANGED` | `change-style.test.js` |
| ChangePersistence | `change-persistence.js` | `decideChangePersistence` | `PERSISTENCE_CHANGED` | `change-persistence.test.js` |
| ChangeTopology | `change-topology.js` | `decideChangeTopology` | `TOPOLOGY_CHANGED` | `change-topology.test.js` |
| GroupServices | `group-services.js` | `decideGroupServices` | `SERVICES_GROUPED` | `group-services.test.js` |
| UngroupServices | `ungroup-services.js` | `decideUngroupServices` | `SERVICES_UNGROUPED` | `ungroup-services.test.js` |
| ScaleService | `scale-service.js` | `decideScaleService` | `SERVICE_SCALED` | `scale-service.test.js` |
| ResetServiceScale | `reset-service-scale.js` | `decideResetServiceScale` | `SERVICE_SCALE_RESET` | `reset-service-scale.test.js` |
| EditArch | `edit-arch.js` | `decideEditArch` | `ARCH_EDITED` | `edit-arch.test.js` |

Every decision has the signature `(state, command, meta)` that `decideScale`, `decideGroup` and `decideEdit` have today, where `meta` is `{ id: command.id, at: command.at }`, built once by the dispatcher.
Each slice exports its event name constant, so the slice is the one place that names what its command records.
`servicesOf(state)`, the imported model's services, is needed by three slices and by `evolve`, so it moves to `src/domain/commands/services.js`, the only shared module of the folder.
A slice imports only domain modules (`result.js`, `style.js`, `requirements.js`, `arch/` and `services.js`), never `decider.js`, so no import cycle is possible.

### The dispatcher

`decide` keeps its name, signature and place in `src/domain/decider.js`.
It looks the command type up in a `Map` from command type to decision, built once at module load, and returns `fail('command-unknown', \`unknown command: ${command.type}\`, { type: command.type })` when there is none, exactly as the switch's `default` does today.
A `Map` is used, not an object, because a `Map` never coerces its key and has no inherited entries: a type such as `constructor`, `toString` or `__proto__`, or an object whose `toString` returns a known name, finds no decision, as with the switch's strict comparison (the bug class fixed in #241).

### Unchanged

- `evolve`, `initialState`, `replay`, `withArch`, `DOC_VERSION` and the `decider` object stay in `decider.js` with their code unchanged.
- `decider.js` keeps every export it has today: it re-exports the ten event name constants from their slices and `GROUP_LABEL_MAX`, so `src/index.js`, `src/features/archline.js` and `src/adapters/document-codec.js` need no edit.
- Every decision returns the same result as today, key order included: accepted events are built as `{ ...meta, name, ... }` in the same order, and every rejection keeps its `code`, `message` and `details`.
- Rejection order inside a command is unchanged; for GroupServices it is share, label, label taken, too small, unknown service, already grouped.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Each command is found, read and tested in one place (Priority: P1)

A maintainer changing one command opens one slice and its scenario file, and nothing else, to see and test everything the command decides.

**Why this priority**: It is the issue's ask and the shared guide's rule for use cases.

**Independent Test**: For each row of the Slices table, run its scenario file alone with `node --test test/commands/<slice>.test.js`.

**Acceptance Scenarios**:

1. **Given** any command of the Slices table, **When** its scenario file runs, **Then** it calls the slice's decision directly with Given/When/Then cases for every acceptance and every rejection code that command has today, and the file passes alone.
   Two moved tests are the exceptions, kept as integration tests in their command's file: the eventline import adapter's `eventline-dsl-invalid` refusal in `import-draft.test.js` (ImportDraft itself has no rejection) and the model update that keeps requirements, positions, the `.arch` text and fixed counts in `update-model.test.js`, which runs `evolve` through the handlers.
2. **Given** every rejection in those files, **When** it is asserted, **Then** the whole result is compared (`kind`, `code`, `message` and `details`), not only the code, so a changed message fails a test.
   A rejection whose message another module writes, `requirement-params-invalid` from `requirements.js` (changed in parallel by #244), is compared by `kind`, `code` and `details` only, with `message` checked to be a string.
3. **Given** every acceptance, **When** it is asserted, **Then** the whole event list is compared, key order included (`JSON.stringify` of the result equals the expected text).
4. **Given** a command that changes nothing (the current mode, persistence, topology, instance count, `.arch` text, an identical model update, a reset of a service with no fixed count), **When** it is decided, **Then** it records no events.
5. **Given** the source of `src/domain/commands/`, **When** the dependency check runs, **Then** every slice is in the domain layer, imports only the domain, and no file imports `decider.js` from that folder.

---

### User Story 2 - `decide` stays under its P0 budget (Priority: P1)

The edit loop runs `decide` on every change, and a dispatcher at CC 30 makes every new command riskier to add.

**Why this priority**: The issue names the CC 30 and CRAP 30.0 at the ceiling.

**Independent Test**: Measure every function in `src/domain/decider.js` and `src/domain/commands/` with ESLint 9's complexity rule, and run the coverage report.

**Acceptance Scenarios**:

1. **Given** `decide`, **When** it is measured, **Then** its CC is at most 8, its branch coverage at least 90% and its CRAP at most 10.
2. **Given** every decision in `src/domain/commands/`, **When** it is measured, **Then** each is at most CC 8 with at least 90% branch coverage and CRAP at most 10; GroupServices, at CC 11 today, is split into ordered checks to get there, with its rejection order unchanged.
3. **Given** a command type with no slice (`Explode`, `constructor`, `toString`, `__proto__`, `hasOwnProperty`, `valueOf`, no type, or an object whose `toString` returns `ChangeStyle`), **When** it is decided, **Then** the result is `command-unknown` with today's message and details.
4. **Given** each command type of the Slices table, **When** `decide` receives it, **Then** it returns what that slice's decision returns for the same state, command and `{ id, at }`.

---

### Edge Cases

- `decide(state, null)` throws a `TypeError` today, a programmer error under constitution IV; the dispatcher reads `command.id` first as the switch does, so it throws the same way.
- A command whose `type` is a `Symbol` throws today when the message is built; it still does.
- Scenario files sit under `test/commands/`, not beside the slices in `src/`: a test imports `node:test`, which the domain layer may not import, and `src/` is shipped to the browser and scanned by the disclosure check.
  The shared guide's rule to use the same command name across layers is how the two halves of a slice are found together.
- `src/domain/commands/` is a subfolder of `src/domain/`, so `test/dependencies.test.js` already places it in the domain layer and folds it into `src/domain` for the folder cycle check; it needs no edit.
- The ImportDraft refusal of bad eventline text belongs to the import adapter; that test moves to `import-draft.test.js` unchanged, because the slice file is where a reader looks for everything about the command.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each command of the Slices table MUST decide in its own file under `src/domain/commands/`, exporting the decision and the event name constant the table names.
- **FR-002**: Each command MUST have one scenario file under `test/commands/` with the same name, holding every Given/When/Then test for that command, as User Story 1 says.
- **FR-003**: `decide` MUST be a dispatcher over a `Map` built once at module load, with the `command-unknown` behavior of the Dispatcher section, and MUST have CC at most 8.
- **FR-004**: The result of `decide` for every command and state MUST be unchanged, key order included; `test/golden/behavior.json` and `test/golden/projection-pin.json` MUST be byte for byte unchanged and MUST NOT be regenerated.
- **FR-005**: A one-off check MUST run the same command matrix (every case of the scenario files plus the unknown types of User Story 2, scenario 3) through `decide` at the branch's merge base with `main` (`332f596` today, `git merge-base origin/main HEAD` after a rebase) and on the branch, compare `JSON.stringify` of every result, and report the outcome in the pull request; the script stays in the scratchpad, not in the repository.
- **FR-006**: Every test in `test/commands.test.js` and every command test in `test/decider.test.js` MUST move to its slice's scenario file with its assertions kept or tightened, never dropped, except `any other command: command-unknown`, which has no slice and moves to `test/decider.test.js` with the dispatcher tests of User Story 2, scenario 3; `test/commands.test.js` is then removed, and the total test count MUST NOT fall below today's 350.
- **FR-007**: The scenario files MUST be committed failing (their slice modules do not exist yet) before the commit that adds the slices; the unknown-type tests of User Story 2, scenario 3 pass on today's code and are characterization tests.
- **FR-008**: `decider.js` MUST keep every current export, and `src/index.js`, `src/features/archline.js` and `src/adapters/document-codec.js` MUST NOT change.
- **FR-009**: `test/dependencies.test.js` MUST pass without edits, with no import cycle between files or folders.
- **FR-010**: `decide` and every exported decision MUST carry a budget block in eventline's form (PERFORMANCE-STANDARDS.md, Annotations), with CC measured by ESLint 9's `complexity` rule run through `npx -y eslint@9` and branch coverage from `node --test --experimental-test-coverage --test-reporter=lcov`, labelled as such.
- **FR-011**: `node scripts/bench.js` MUST run three times before (at the merge base, commit `332f596`) and three times after, and both tables MUST be in the pull request; the 10x edit loop MUST stay under 50 ms.
- **FR-012**: An ADR (numbered ADR-0014 until merge) MUST record that each command decides in its own slice; `docs/adr/README.md`, the Boundaries section of `docs/guardrails/ARCHITECTURE.md` and the Durable boundaries of `docs/architecture/README.md` MUST name `src/domain/commands/`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `decide` measures CC at most 8 (30 today) and CRAP at most 10 (30.0 today); every decision in `src/domain/commands/` measures CC at most 8 and CRAP at most 10.
- **SC-002**: The command matrix of FR-005 gives identical `JSON.stringify` output for every case at the merge base and on the branch.
- **SC-003**: `git diff $(git merge-base origin/main HEAD) -- test/golden` is empty, and the full suite (350 tests today, at least as many after), the dependency check, the product boundary check and the disclosure check pass in CI.
- **SC-004**: The 10x edit loop stays under 50 ms in both topologies in every bench run after the change.

## Assumptions

- archline is unreleased, so the new module paths break no one; the public entry, `src/index.js`, is unchanged.
- `evolve` is also a P0 switch, at CC 11 today, over the target of 8; it is out of scope for #237, which names `decide`, and is reported in the pull request as a follow-up.
- Other work runs in parallel on `src/domain/graph.js` and `src/domain/requirements.js` (#244), `src/adapters/document-codec.js`, and a measure script (#245); this feature edits none of them, and leaves PERFORMANCE-STANDARDS.md to #245.
- `products/eventline/scripts/measure.js` does not run on Windows (it spawns `npx` without a shell); that is #245's to fix, so CC here comes from ESLint 9 run directly with the same `complexity` rule.
- The constitution needs no amendment: principles I, III and V already require pure decisions, inward dependencies and Given/When/Then tests per command.
- After #245 merged during this work, `npm run measure` replaced the scratch ESLint run and the allow-list entry for `decide` was removed; it reports `decideEditArch` at 87.5% branch coverage, under US2 AC2, because its message branch for an error without a line has no input that reaches it, a branch the old switch never ran either.
