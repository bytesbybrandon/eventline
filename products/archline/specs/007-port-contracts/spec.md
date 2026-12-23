# Feature Specification: Shared contract tests for archline's ports

**Feature Directory**: `specs/007-port-contracts`

**Created**: 2026-12-22

**Status**: Ready (owner decisions of 2026-12-22 applied)

**Input**: User description: "Issue #236 (https://github.com/bytesbybrandon/productline/issues/236): archline: shared contract tests for its ports."
The 2026-12-21 guideline audit found that archline has clock, id and document-codec ports but no shared contract suite that every implementation must pass, and that the site uses `localStorage` directly.
The shared architecture guide asks that every port own one behavioral contract suite that every mock, local and real adapter passes, in two layers: a safety layer every adapter passes and a capability layer for what only some adapters do.
This feature adds one suite per port (clock, ids, and a new document store for saving and loading documents), runs each against the default adapters and an in-memory test double, and routes the site's saved model and the CLI's document reads through the document store.
Spec 006 (typed errors, #235, merged as PR #238) supplies `serviceError`, the CLI exit codes and `file-unreadable` for every CLI file error; this spec owns the document store and the site's storage warning.

## Ports

| Port | Operations | Default adapters | Test double |
|---|---|---|---|
| Clock | `now()` returns the current time as an ISO 8601 UTC string | `systemClock` | a fixed clock |
| Ids | `next()` returns a new id string | `uuidv7Ids` | a counter |
| Document store | `load(key)` and `save(key, doc)`, both returning results | web storage (the site), files (the CLI) | an in-memory store |

The document store speaks documents, not text: `save` writes `encodeDocument(doc)` and `load` passes what it reads through `decodeDocument`, so every adapter round-trips through the real saved format (constitution IV).
A key names one saved document: the site uses one fixed key, `archline.document` as today; the CLI uses the file path.
Each adapter receives its backend by injection, as the eventline parser is injected today: the web adapter takes a Storage-shaped object and the file adapter takes the file functions, so `src/adapters/` imports no Node or browser module and `src/index.js` still loads in the browser.

### Load and save results

| Situation | `load(key)` | `save(key, doc)` |
|---|---|---|
| Nothing saved under the key | `ok(null)` | not applicable |
| Saved and readable | `ok(doc)`, the decoded document | `ok` |
| Saved text is not a valid document | the codec's rejection, unchanged (`document-unreadable`, `document-invalid` or `document-version-unsupported`) | not applicable |
| The backend fails (quota exceeded) | not applicable | `storage-full` |
| The backend fails otherwise (storage denied, permission, a directory at the path) | `storage-unavailable` | `storage-unavailable` |

A storage failure is built with spec 006's `serviceError(code, message, { service, operation, cause })`, so it is `{ ok: false, error: { kind: 'ServiceError', code, message, service, operation, retryable: false, cause, details: {} } }`.
`code` is `storage-full` when the backend throws a `QuotaExceededError` and `storage-unavailable` for any other throw.
`service` is `storage` for the web store and `file-system` for the file store; `operation` is `load` or `save`; `cause` is the thrown error.
`message` names the operation and the key and carries the backend's own message: `cannot <load|save> <key>: <backend message>`.
`retryable` is informational only and stays `false`; nothing retries (owner decision 7).
A storage failure MUST NOT be built with `fail()`, because that marks it a `BusinessError`.
No operation of any port throws for these situations.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every adapter passes its port's contract (Priority: P1)

A maintainer replacing an adapter, or adding one (hosted storage later), runs one shared suite and knows the replacement behaves like the one it replaces.

**Why this priority**: It is the issue's ask and the shared architecture guide's rule for every port.

**Independent Test**: Run the contract suites; each runs once per adapter and once against the test double.

**Acceptance Scenarios**:

1. **Given** any clock adapter or double, **When** `now()` is called repeatedly, **Then** each call returns, without throwing and not as a promise, a string `s` for which `new Date(s).toISOString() === s`.
2. **Given** any id adapter or double, **When** `next()` is called 1,000 times on one instance, **Then** each call returns a non-empty string and no two are equal.
3. **Given** any document store adapter or double and a key never saved, **When** `load(key)` runs, **Then** it returns `ok(null)`.
4. **Given** a document saved under a key (the baseline, and an imported model with requirements recorded), **When** `load(key)` runs, **Then** it returns `ok(doc)` and `encodeDocument` of the loaded document equals `encodeDocument` of the saved one.
5. **Given** two saves under one key, **When** the key is loaded, **Then** the second document is returned; **Given** saves under two keys, **Then** each key returns its own document.
6. **Given** text under a key that is not a valid archline document, **When** `load(key)` runs, **Then** it returns the codec's rejection with the code `decodeDocument` gives for that text.
7. **Given** a backend that fails on read or on write, **When** `load` or `save` runs, **Then** it returns the `storage-unavailable` failure of the Load and save results table and does not throw; **Given** a backend whose write throws a `QuotaExceededError`, **Then** `save` returns `storage-full`.
8. **Given** the capability layer, **When** it runs, **Then** `uuidv7Ids` still gives version 7, variant 10, time-ordered ids (today's test), and the fixed clock returns the time it was given.

---

### User Story 2 - The site and the CLI save and load through the port (Priority: P1)

A user of the site keeps their saved model across visits and is told when it is not being saved, and a user of the CLI reads documents from files exactly as today.

**Why this priority**: The issue names the direct `localStorage` use; the port only protects code that goes through it.

**Independent Test**: Run the CLI tests and the site wiring check; open the site with storage allowed, with storage blocked and with the quota exceeded.

**Acceptance Scenarios**:

1. **Given** the site with a saved model, **When** it opens with no share link, **Then** it restores the model with the note `Restored saved model.`, as today.
2. **Given** the site with a saved model that fails to decode, **When** it opens, **Then** it opens the baseline with the note `Saved model ignored: <message>`, as today.
3. **Given** a browser that blocks storage (reading `localStorage` throws), **When** the site opens, **Then** it draws the baseline with the note `Baseline loaded.` and the storage warning, instead of failing to start, and later changes still work in memory.
4. **Given** a save that fails (quota exceeded, or storage blocked), **When** the model changes, **Then** the model keeps working in memory and the storage warning shows.
5. **Given** a storage warning on screen, **When** a later save succeeds, **Then** the warning is cleared.
6. **Given** the CLI and an existing document file, **When** `apply --state <file>` or `view <file>` runs, **Then** the output is unchanged.
7. **Given** the CLI and a `--state` or `view` path with no file, or a directory at the path, **When** the command runs, **Then** it prints `file-unreadable: cannot read <path>: ENOENT` (or `EISDIR`) to stderr and exits 74, unchanged from spec 006.
8. **Given** the site and the CLI sources, **When** the wiring check runs, **Then** `site/` reads and writes `localStorage` only by passing it to the web store at the composition root, and `bin/` calls `decodeDocument` nowhere, because documents reach it only through the file store.

---

### Storage warning

The site shows the storage warning in its own line, `#storage-warning`, under the diagram status, so a later status message does not hide it.
Its text is `Not saved: <message>` for a failed save and `Saved model not loaded: <message>` for a failed load, where `<message>` is the storage failure's message.
The site saves on every render, the first render included, so a load warning is replaced by the first save's outcome: cleared if that save succeeds, a save warning if it fails.
A codec rejection of saved text is not a storage failure: it keeps the note `Saved model ignored: <message>` and shows no warning.

### Edge Cases

- Share links, JSON export and JSON import in the site are transports, not storage: they keep using the codec directly and stay outside the port.
- The CLI's `.dsl` input is an eventline model, not an archline document: `import-eventline` keeps reading it with `fs`.
- The CLI writes documents to stdout, not to files, so it only loads through the port; no `--out` flag is added.
- The file store reads a missing file as `ok(null)`; the CLI turns that into spec 006's `file-unreadable` (`cannot read <path>: ENOENT`), because for the CLI a missing `--state` file is an error while for the site an empty slot is the first visit.
- The file store's `storage-unavailable` for a directory or any other Node system error is also reported by the CLI as `file-unreadable` with the system error code, so every CLI file error keeps spec 006's one code and exit 74.
- The web store reaches `localStorage` only when an operation runs, so a browser that throws on the property read itself gives a storage failure instead of an exception at startup.
- The existing ad-hoc stubs in `test/support/new-api.js`, `test/features.test.js` and `test/adapters.test.js` (for example `{ next: () => 'i' }`) are not adapters and are not run through the contracts; they stay as they are.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each port in the Ports table MUST have one shared contract suite in `products/archline/test/contracts/` with a safety layer (User Story 1, scenarios 1 to 7, by port) and a capability layer (scenario 8).
- **FR-002**: Every default adapter and every test double in the Ports table MUST run through its port's suite, the web store against a Storage-shaped fake and the file store against real `node:fs` in a temporary folder.
- **FR-003**: The document store MUST behave as the Load and save results table says, and no port operation MUST throw for the situations it lists.
- **FR-004**: A storage failure MUST be spec 006's `ServiceError`, with the codes, `service`, `operation` and `message` of the Load and save results section.
- **FR-005**: The test doubles MUST be named for what they simulate and MUST state their limits in a one-line comment (in memory only, lost when the process ends, no caller scope); the in-memory store MUST take an option that makes its reads or writes fail, so it runs User Story 1, scenario 7.
- **FR-006**: The site MUST load and save its saved model through the web store, with the behavior of User Story 2, scenarios 1 to 5, and the Storage warning section.
- **FR-007**: The CLI MUST read documents through the file store, with the behavior of User Story 2, scenarios 6 and 7.
- **FR-008**: A test MUST check the wiring of User Story 2, scenario 8.
- **FR-009**: Each behavior change MUST have its test committed failing before the change that makes it pass: the document store contract (User Story 1, scenarios 3 to 7, failing because no store exists, including the web store over a fake whose `localStorage` read throws) and the wiring check (User Story 2, scenario 8).
- **FR-009a**: The clock and id suites describe adapters that already conform, so they pass when first committed; they are characterization tests, and SC-002 shows that they can fail.
- **FR-009b**: The CLI scenarios (User Story 2, scenarios 6 and 7) are already pinned by spec 006's tests in `test/cli.test.js`; they stay unedited and pass before and after the rewiring.
- **FR-009c**: The site has no unit tests; its warning and blocked-storage start (User Story 2, scenarios 3 to 5) are checked in a browser with Playwright, with the result noted in the pull request.
- **FR-010**: `test/golden/behavior.json` MUST be unchanged, `test/dependencies.test.js` and the repository's `test/product-boundaries.test.js` MUST pass without edits, and `src/index.js` MUST keep every current export.
- **FR-011**: Every new exported function MUST carry a budget block in eventline's form (PERFORMANCE-STANDARDS.md, Annotations), with complexity counted by hand and branch coverage from `node --test --experimental-test-coverage --test-reporter=lcov`, labelled as such; P0 functions (`decide`, `evolve`, `project`, `metrics`) MUST NOT change, so no P0 budget block or bench table is needed.
- **FR-012**: An ADR (numbered ADR-0013 until merge) MUST record the document store port and the contract rule, and `docs/guardrails/ARCHITECTURE.md` (Boundaries, Patterns and the Default ports and caller scope waivers) and `docs/architecture/README.md` MUST name the new port and adapters.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The contract suites run 2 clock, 2 id and 3 document store targets, and every target passes its safety layer.
- **SC-002**: A deliberately broken double (a clock returning `'t'`, ids always `'i'`, a store that throws on a failing backend) fails its suite, shown once in the pull request.
- **SC-003**: The site opens with storage blocked and with the quota exceeded (checked in a browser with Playwright, noted in the pull request): both draw the diagram, show the storage warning and fire no unexpected-error message.
- **SC-004**: `test/golden/behavior.json` is byte for byte unchanged, `src/index.js` exports every name it exported before, and the full suite (209 tests today plus the new ones), the dependency check, the product boundary check and the disclosure check pass in CI.

## Assumptions

- Spec 006 (typed errors, #235) defines `ServiceError` and merged as PR #238; this feature uses it and defines no error type of its own.
- Caller scope stays waived for the document store (`docs/guardrails/ARCHITECTURE.md`, Waivers): one local user, browser storage and local files (owner approved 2026-12-22, decision 9).
- archline is unreleased, so the site's new warning is not a breaking change for anyone.
- The file store's `save` has no production caller today, because the CLI prints documents to stdout; it is kept so the file store passes the same contract (owner approved 2026-12-22, decision 10).
- The CLI's `.dsl` read stays on direct file reads (Edge Cases; owner approved 2026-12-22, decision 11).
- No correlation ids or telemetry: the default-ports waiver covers the document store too (owner approved 2026-12-22, decision 6).
- The constitution is already at 1.2.0 from spec 006 and this spec needs no amendment: principle IV covers storage failures as `ServiceError`.
