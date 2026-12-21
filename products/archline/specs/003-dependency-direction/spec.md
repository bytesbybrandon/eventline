# Feature Specification: Fix the engine dependency direction

**Feature Directory**: `specs/003-dependency-direction`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Issue #4 (https://github.com/bytesbybrandon/archline/issues/4): Fix the engine dependency direction."
The engine adopted in #10 breaks constitution principle III at the folder level, as `docs/guardrails/ARCHITECTURE.md` (Known violations) lists: `src/domain/decider.js` imports `src/arch/` while `src/arch/modules/` import `src/domain/graph.js` (a loop between the two folders), and `src/arch/groupings.js` imports `src/adapters/eventline.js` while the adapters import `src/arch/` (another loop).
This feature restores the inward direction without changing any behavior, so later work (the shared kernel, stable ids, new `.arch` modules) builds on a clean structure.

## Target layout

- `src/domain/`: the decider, graph, projection, requirements and results, plus:
  - `src/domain/style.js`: the style constants (`MODES`, `PERSISTENCES`, `TOPOLOGIES`, `SHARES`, `MAX_INSTANCES`, `persistenceForMode`), imported by the graph and the `.arch` modules;
  - `src/domain/keys.js`: `elementKey`, imported by the eventline adapter and the `.arch` groupings;
  - `src/domain/arch/`: the `.arch` language (lexer, modules, edits, groupings), moved from `src/arch/`.
- `src/kernel/`: the local, archline-agnostic kernel (until issue #6).
- `src/features/`, `src/adapters/`, `src/index.js`: unchanged in role.

## Layer rules

Layers, by folder: `kernel`, `domain` (including `domain/arch`), `features`, `adapters`, and the entry `src/index.js`.

| Layer | May import |
|---|---|
| kernel | nothing in `src/` |
| domain | domain, kernel |
| features | features, domain |
| adapters | adapters, features, domain, kernel |
| `src/index.js` | any layer |
| `bin/`, `site/` | `src/index.js` only, plus the eventline parser they inject (`eventline-axi` in `bin/`, the vendored bundle in `site/`) and Node built-in modules (`node:*`) in `bin/` |

The check covers relative imports and package imports in `src/`, `bin/` and `site/`; a file in a folder the table does not list fails the check until the table names its layer.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The domain depends on nothing outside it (Priority: P1)

A maintainer changing an adapter (eventline translation, document codec, ports) cannot break the domain, because the domain never imports adapters, features, the site or the CLI.

**Why this priority**: Constitution principle III is a MUST; the domain must be testable and reusable on its own.

**Independent Test**: Run the dependency check over `src/`.

**Acceptance Scenarios**:

1. **Given** the source tree and the target layout, **When** the dependency check runs, **Then** every import follows the Layer rules table, for every file in `src/`, `bin/` and `site/`.
2. **Given** the source tree, **When** the dependency check runs, **Then** there is no import cycle between files, and no cycle between folders (`src/domain/arch/` counts as part of `src/domain/`).
3. **Given** a change that adds a forbidden import or a cycle, **When** the tests run, **Then** the check fails and names, for a forbidden import, the importing file, the imported path and the rule it breaks, and for a cycle, every file or folder along it in order.

---

### User Story 2 - Nothing else changes (Priority: P1)

A user of the library, CLI or site sees exactly the same behavior.

**Why this priority**: This is a restructure; behavior is pinned by the recorded scenarios.

**Independent Test**: Run the full suite.

**Acceptance Scenarios**:

1. **Given** the 98 recorded scenarios, **When** they run after the restructure, **Then** every recording is unchanged.
2. **Given** the public entry `src/index.js`, **When** it is imported, **Then** it exports the same names as before.

---

### Edge Cases

- The `.arch` language is pure (text in, overlay out) and moves into the domain; the local kernel it uses is a pure, archline-agnostic library the domain may import until issue #6 replaces it with the published kernel package.
- The eventline adapter may import the domain (for shared keys and results); the domain may not import it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The source MUST follow the Target layout.
- **FR-002**: Every import in `src/`, `bin/` and `site/` MUST follow the Layer rules; in particular, files under `src/domain/` MUST NOT import `src/adapters/`, `src/features/`, `site/` or `bin/`.
- **FR-003**: There MUST be no import cycle between files and no cycle between layers.
- **FR-004**: A test MUST enforce FR-002 and FR-003 with the failure output of User Story 1, scenario 3.
- **FR-005**: Every recorded scenario MUST be unchanged, and `src/index.js` MUST export the same names.
- **FR-006**: `docs/guardrails/ARCHITECTURE.md` and `docs/architecture/README.md` MUST describe the new layout, and the Known violations section MUST be removed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The dependency check passes on the new layout, fails on the current layout (shown by running it before the move), and fails when a forbidden import or a cycle is added.
- **SC-002**: `test/golden/behavior.json` is byte for byte unchanged, and `src/index.js` exports the same names (compared before and after).
- **SC-003**: The full test suite and the disclosure check pass in CI.

## Assumptions

- File moves are allowed; only `src/index.js` is a public entry, and its exports stay the same.
- The local kernel stays where it is until issue #6.
