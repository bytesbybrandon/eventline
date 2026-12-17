# Feature Specification: Adopt the Dyad engine

**Feature Directory**: `specs/001-dyad-engine`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Issue #3 (https://github.com/bytesbybrandon/archline/issues/3): Adopt the Dyad engine with its behavior pinned."
Part of the approved engine port plan ([docs/project/ENGINE-PORT-PLAN.md](../../docs/project/ENGINE-PORT-PLAN.md), tracking issue #9).
The archline engine exists twice: this repository's (pure, tested, behind) and the Dyad workbench's (`bytesbybrandon/archline-dyad`, `src/engine/` at commit `595118e`, ahead, untested below the UI).
The workbench engine adds three style axes, microservices with an outbox relay, service groupings and fixed scaling, model updates that keep work, and the `.arch` text that holds style and deployment choices, in a new document format.
This feature makes that engine archline's engine.
The goal is the behavior that is best for archline's users, not parity with either engine: bugs found in the adopted engine are fixed here, and the recorded scenarios pin the corrected behavior so issue #4 can restructure without changing it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One engine with everything the workbench can do (Priority: P1)

An architect using archline's library can do everything the workbench engine offers: every command in Appendix A and every public function in Appendix B.

**Why this priority**: Without it there are still two engines, and the UI cannot move onto archline's.

**Independent Test**: Run each command of Appendix A on the bundled examples through archline's public entry and check the resulting document, view and timeline against the recorded scenarios.

**Acceptance Scenarios**:

1. **Given** an imported model with two contexts in microservices topology, **When** the two services are grouped onto one store, **Then** the view shows one shared store owned by both, and the `.arch` text gains one `group` line.
2. **Given** a grouping, **When** it is ungrouped, **Then** its line leaves the `.arch` text, and a `unit` grouping's `scale` line leaves with it.
3. **Given** an imported model and a fixed instance count on one service, **When** a newer version of the model is imported as an update, **Then** requirements, positions, the `.arch` text and the fixed count are kept.
4. **Given** a fixed count, **When** it is reset, **Then** its `scale` line leaves the text and the service follows traffic again.
5. **Given** `.arch` text with an error, **When** it is submitted as an edit, **Then** the edit is refused with `arch-invalid`, the line and message, and the document is unchanged.

---

### User Story 2 - Behavior pinned before anything moves (Priority: P1)

A maintainer can see every observable behavior of the engine as recorded scenarios, and why each differs from what either earlier engine did.

**Why this priority**: Issue #4 restructures the engine; without pinned behavior it cannot show it changed nothing.

**Independent Test**: Run the scenario suite; read the PR's table of differences.

**Acceptance Scenarios**:

1. **Given** the scenario suite, **When** it runs, **Then** it covers, as Appendix C lists: every combination of the three style axes; each requirement in each topology; requirements on a model with several contexts, alone and with a store grouping, a unit grouping and a fixed count; a model update; ungrouping and scale reset; `.arch` edits; and each edge case below.
2. **Given** the 36 scenarios recorded before this feature, and the workbench engine at `595118e` run on the same scenarios, **When** the new recordings are compared with both, **Then** each difference is listed in the PR as an intended change, a fixed bug, or a bug deferred to a named issue, with its reason.
3. **Given** a scenario, **When** it is recorded twice, **Then** the recordings are identical.

---

### User Story 3 - Only current documents open (Priority: P1)

archline is unreleased and nothing has saved documents worth keeping, so it opens only documents in the current format.

**Why this priority**: Upgrade code for formats no user has is cost with no benefit.

**Independent Test**: Open a current document, an older-format document and a broken one.

**Acceptance Scenarios**:

1. **Given** a saved current document, **When** it is opened from a file, storage or a share link, **Then** it opens as saved.
2. **Given** a document of any other version (including documents saved by either earlier engine), **When** it is opened, **Then** it is refused with `document-version-unsupported` and a message, and nothing is upgraded.
3. **Given** a current document whose `.arch` text has an error, **When** it is opened, **Then** it is refused with `document-invalid` and a message naming the line.

---

### User Story 4 - Every refusal is visible (Priority: P2)

A tool or UI author can rely on every way a command can be refused, each with a stable code.

**Why this priority**: The constitution requires typed rejections with tests; the workbench has none below the UI.

**Independent Test**: For each row of Appendix A, trigger each refusal and check its code and that the document is unchanged.

**Acceptance Scenarios**:

1. **Given** each command and each refusal code Appendix A lists for it, **When** the refusal is triggered, **Then** the result carries that code and a message, and no event is recorded.
2. **Given** a command that would change nothing (the same style, persistence, topology, count, text, or an identical model update), **When** it runs, **Then** it records no event; a model update is identical when its source name and source text equal the current ones.

---

### User Story 5 - The browser reads models exactly as the library does (Priority: P2)

A person importing a model in the browser gets the same result as the CLI.

**Why this priority**: The engine relies on eventline behavior that only recent releases have.

**Independent Test**: Parse every fixture with the vendored browser bundle and the pinned package and compare.

**Acceptance Scenarios**:

1. **Given** the pinned eventline release, **When** every fixture is parsed by the vendored bundle and by the package, **Then** the parsed models are identical.
2. **Given** a vendored bundle from another release, **When** the check runs, **Then** it fails.

---

### User Story 6 - Existing entry points keep working (Priority: P3)

A person using the CLI or the current static site can still do what they do today.

**Why this priority**: The site is a stopgap until the real UI is built on this engine, but it must not break.

**Independent Test**: Run the CLI commands and the site's main flows against the engine.

**Acceptance Scenarios**:

1. **Given** the CLI commands `baseline`, `import-eventline`, `apply` and `view`, **When** they run, **Then** they succeed and read and print the current version documents.
2. **Given** the static site, **When** a person imports an example, records a requirement, toggles the communication style and opens a share link, **Then** each flow completes; results follow this engine (toggling to request-response changes only how components talk, not the store), and the new capabilities are not added to the site or the CLI.

---

### Edge Cases

- A grouping or fixed count names a service an updated model no longer has: it stays in the `.arch` text, does nothing, and takes effect again when the model regains the service.
- A grouping left with fewer than two current services does nothing until the services return.
- Microservices on a model with no contexts or boundaries: everything stays in one core service.
- Event-driven with a state store: a bus and one outbox relay per store appear; event-sourced has no bus.

Each edge case has a recorded scenario (Appendix C).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: archline's public entry MUST offer every command in Appendix A and every function in Appendix B.
- **FR-002**: The `.arch` text MUST be the source of truth for style, groupings and fixed counts; mode, persistence, topology, groupings and scaling MUST be derived from it in memory and MUST NOT be saved in files, storage or share links.
- **FR-003**: Only documents in the current format MUST open; every other version MUST be refused with `document-version-unsupported`, and text that is not a document MUST be refused with `document-unreadable`, and the engine MUST contain no upgrade code for earlier formats.
- **FR-004**: Every refusal in Appendix A MUST return a typed rejection with its code and record no event; a command that changes nothing MUST record no event.
- **FR-005**: Recorded scenarios MUST cover Appendix C, and the PR MUST list every difference from the 36 earlier recordings and from the workbench engine at `595118e`, each as an intended change, a fixed bug, or a bug deferred to a named issue, with its reason.
- **FR-006**: The import MUST pass eventline text to the parser unchanged (the workbench's `readmodel` to `view` rewrite is a bug: eventline 1.22.0 reads both keywords, and the rewrite turns `readmodel from [X]` into a different statement); fixtures MUST use both `view` and `readmodel`.
- **FR-006a**: `eventline-axi` MUST be pinned to exactly 1.22.0, and the vendored browser bundle MUST parse every fixture exactly as the pinned package does; differences caused by moving from 1.21.0 (the workbench's) to 1.22.0 MUST be listed separately.
- **FR-007**: The CLI and the static site MUST keep today's flows working, with results following this engine, and MUST NOT gain the new capabilities in this feature.
- **FR-008**: ADRs MUST record the `.arch` text and document the current version, and the style axes and topology; the event model doc MUST list every command and event in Appendix A.
- **FR-009**: The engine MUST satisfy constitution principles I, II, IV, V and VI after this feature; principle III (dependency direction) is fixed in issue #4, and its known violations MUST be listed in this feature's plan.
- **FR-010**: Bugs found in the adopted engine MUST be fixed in this feature unless the owner defers one to a named issue.

### Key Entities

- **Document (the current version, numbered 5, a number neither earlier engine used, so their documents are refused by version)**: what is saved: `version`, the `.arch` text, the imported draft with its source text, recorded requirements and positions.
- **`.arch` text**: versioned text with modules (`style`, `deploy`) holding the style line, groupings (`group` shares a store, `unit` deploys together) and fixed counts (`scale`).
- **Draft**: the style-neutral translation of an eventline model, including microservice candidates per context or boundary.
- **Recording**: what a scenario produces, compared field by field: the saved document with each requirement's `id` and `at` removed; the view's mode, persistence and topology; its nodes by role, kind, label, instance count and trace refs; its edges by the labels of their ends and their own label; its groups; and the timeline's event names, summaries and changes. Generated ids and times never appear; node ids appear only through the labels of the nodes they join.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every scenario in Appendix C has a recording, and two runs give identical recordings.
- **SC-002**: Every refusal code of every command in Appendix A has at least one test.
- **SC-003**: A saved current document reopens as the same recording, and an older-format document is refused.
- **SC-004**: The full test suite and the disclosure check pass in CI.
- **SC-005**: The PR's difference table covers every difference against both earlier baselines, each marked intended, fixed or deferred to a named issue, and the owner accepts it at PR review.

## Assumptions

- The workbench engine at commit `595118e` of `bytesbybrandon/archline-dyad` is the starting point; later workbench commits do not touch `src/engine/`.
- The owner keeps engine changes in the workbench frozen until issue #8.
- The comparison against `595118e` is a one-off check run during this feature from a checkout of the workbench repository, with eventline 1.21.0; it is not part of CI.
- The engine relies on these eventline model fields: `system.name`, `services`, `actors`, `commands` with `actor`, `context`, `boundary`, `branches` (with `emits` and `reject`) and `always`, `views` with `sources`, `policies` with `name`, `context`, `trigger` and `rules` (with `worker`, `command` and `emits`), `boundaries` and `events`.
- The local kernel comes along unchanged (issue #6 replaces it); stable eventline ids are not used yet (issue #5).
- The React UI and CLI commands for the new capabilities are separate future work.

## Appendix A: Commands and refusals

| Command | Records | Refusal codes |
|---|---|---|
| RecordRequirement | the requirement event | `requirement-unknown`, `requirement-params-invalid` |
| ImportDraft | `architecture-draft-imported` | none (the import adapter refuses bad text with `eventline-dsl-invalid`) |
| UpdateModel | `architecture-model-updated`, or nothing when the model is identical | `model-missing` |
| ChangeStyle | `architecture-style-changed` | `mode-unknown` |
| ChangePersistence | `architecture-persistence-changed` | `persistence-unknown` |
| ChangeTopology | `architecture-topology-changed` | `topology-unknown` |
| GroupServices | `architecture-services-grouped` | `share-unknown`, `grouping-label-invalid`, `grouping-label-taken`, `grouping-too-small`, `service-unknown`, `service-already-grouped` |
| UngroupServices | `architecture-services-ungrouped` | `grouping-unknown` |
| ScaleService | `architecture-service-scaled` | `service-unknown`, `instances-invalid` |
| ResetServiceScale | `architecture-service-scale-reset`, or nothing when not fixed | none |
| EditArch | `architecture-text-edited` | `arch-invalid` |
| any other | nothing | `command-unknown` |

Opening a document refuses with `document-unreadable`, `document-version-unsupported` or `document-invalid`.
Requirement events are the five in `docs/design/EVENT-MODEL.md`.

## Appendix B: Public functions

`createArchline`, `movePosition`, `clearPositions`, `initialState`, `decide`, `evolve`, `replay`, `DOC_VERSION`, `project`, `metrics`, `REQUIREMENTS`, `requirementNames`, `MODES`, `PERSISTENCES`, `TOPOLOGIES`, `SHARES`, `MAX_INSTANCES`, `importEventlineDsl`, `translateEventlineModel`, `systemClock`, `uuidv7Ids`, `encodeShare`, `decodeShare`, `decodeDocument`, `parseArch`, `DEFAULT_ARCH`.
`createArchline` returns one handler per command in Appendix A.

## Appendix C: Recorded scenarios

- Baselines: every combination of mode, persistence and topology (8).
- Each requirement alone in monolith and in microservices, on the default style.
- All requirements together in monolith and in microservices.
- Imports of each bundled example in each topology.
- A model with several contexts in microservices: alone; with a store grouping; with a unit grouping; with a fixed count; and each of those followed by every requirement.
- Ungrouping a store grouping and a unit grouping with a scale line; resetting a fixed count.
- A model update that keeps everything; one that removes a grouped service (orphaned grouping); one that leaves a grouping with one service; and one that brings the service back.
- Microservices on a model with no contexts or boundaries.
- Event-driven with a state store, in each topology (bus and outbox relays).
- `.arch` edits: a valid edit, each refusal, and a style change made by command appearing in the text.
- Opening a current document, an older-format document and a document with broken `.arch` text.

## Clarifications

### Session 2026-12-17

- Q: Should the CLI and the stopgap site also expose the new capabilities, or only keep today's flows working? → A: Only keep today's flows working; the Dyad workbench shows the new capabilities, and CLI commands for them are a separate issue.
- Q: Should the adopted engine match the workbench engine exactly? → A: No; aim for what is best for archline and its users; specs can change and bugs found are fixed, each listed in the PR.
