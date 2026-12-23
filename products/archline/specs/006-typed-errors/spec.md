# Feature Specification: Typed service and unexpected errors

**Feature Directory**: `specs/006-typed-errors`

**Created**: 2026-12-22

**Status**: Draft

**Input**: Issue #235 (https://github.com/bytesbybrandon/productline/issues/235): "archline: typed service and unexpected errors".
archline returns only `BusinessError` results.
The shared architecture guide (Error Handling) asks for three kinds: `BusinessError` (an expected rejection), `ServiceError` (a port or adapter failed, with service, operation, cause and retryability) and `UnexpectedError` (a bug, which fails closed).
Today a failing adapter is either swallowed, thrown raw, or mislabelled as the user's fault.

## Current behavior (verified 2026-12-22 on `main` at `1906230`)

| Path | Input | Today |
|---|---|---|
| CLI `view`, `apply --state`, `import-eventline` | a missing file or a directory | uncaught `ENOENT` or `EISDIR` with a Node stack trace, exit 1 |
| `decodeDocument` | `"requirements": [null]` | throws `TypeError: Cannot read properties of null (reading 'name')` |
| `decodeShare` | a valid base64 link holding `"requirements": [null]` | `document-unreadable`, "share link is damaged", because its `try` also wraps `decodeDocument` |
| `importEventlineDsl` | a parser that throws a `TypeError` (no `line`) | `eventline-dsl-invalid`, a `BusinessError` blaming the model |
| `importEventlineDsl` | a parsed model that `translateEventlineModel` cannot read | throws, because translation runs outside the `try` |
| site load | `localStorage.getItem` throws (storage blocked) | uncaught in the top-level `loadInitial()` call (`site/app.js` line 264), so the first render never runs |
| site save | `localStorage.setItem` throws (quota, private mode) | swallowed; the user is never told the model is not saved |
| site eventline import | the vendored parser did not load | `BusinessError`-styled text "eventline parser not loaded" |

A real eventline `ParseError` carries a numeric `line`; the `TypeError` above carries none.
`parse` throws only `ParseError` in the pinned `eventline-axi` 1.22.0 (`products/archline/node_modules`), the workspace's 1.28.1 and the vendored bundle; their plain `Error` throws are in `check`, `render` and the folder loader, which archline does not call.
No recording in `test/golden/behavior.json` holds a rejection.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The CLI says which kind of failure happened (Priority: P1)

An architect or an agent running the CLI can tell from the exit code and the first line on stderr whether their input was refused, the file system failed, or archline has a bug.

**Why this priority**: Agents drive the CLI; a stack trace with exit 1 looks the same as a business rejection.

**Independent Test**: Spawn the CLI on a missing file, a directory, a business rejection and a forced throw, and read the exit code and stderr.

**Acceptance Scenarios**:

1. **Given** a path that does not exist, **When** `view`, `apply --state` or `import-eventline` reads it, **Then** the CLI exits with the ServiceError code (FR-007, pending Q5) and prints one line `file-unreadable: cannot read <path>: ENOENT`, with no stack trace.
2. **Given** a directory as the path, **When** the CLI reads it, **Then** it exits with the ServiceError code and prints `file-unreadable: cannot read <path>: EISDIR`.
3. **Given** a business rejection (an unknown requirement, a document of another version), **When** the CLI runs, **Then** it exits 1 and prints `<code>: <message>` exactly as today.
4. **Given** any throw that no adapter expected, **When** the CLI runs, **Then** it exits with the UnexpectedError code and prints `unexpected: archline hit an unexpected error: <message>`, and prints nothing on stdout.

---

### User Story 2 - The site says when the model is not saved (Priority: P1)

An architect whose browser blocks or fills local storage keeps working in memory and is told, once, that the model is not being saved and how to keep it.

**Why this priority**: Today a full or blocked storage loses work silently, or stops the page from starting.

**Independent Test**: Unit-test the storage adapter in Node with a fake storage that throws; check the site's notice by hand or with Playwright.

**Acceptance Scenarios**:

1. **Given** storage that throws on read, **When** the site starts, **Then** it opens the baseline in memory and shows "Saved model unavailable: browser storage is blocked. Export JSON to keep your work."
2. **Given** storage that throws a `QuotaExceededError` on write, **When** the model changes, **Then** a storage notice reads "Not saved: browser storage is full. Export JSON to keep your work." and stays until a save succeeds.
3. **Given** storage that throws any other error on write, **When** the model changes, **Then** the notice reads "Not saved: browser storage is unavailable. Export JSON to keep your work."
4. **Given** a notice is shown, **When** a later save succeeds, **Then** the notice clears.
5. **Given** a saved model that fails `decodeDocument`, **When** the site starts, **Then** it shows "Saved model ignored: <message>" exactly as today.

---

### User Story 3 - A bug is never blamed on the user's input (Priority: P2)

A library caller (the site, the CLI, a test) receives `UnexpectedError` for a failure inside archline or its parser, and `BusinessError` only when the input is at fault.

**Why this priority**: A wrong kind sends the user to fix a model that is fine, and hides bugs from the owner.

**Independent Test**: Call `importEventlineDsl`, `decodeDocument` and `decodeShare` with the inputs in Current behavior.

**Acceptance Scenarios**:

1. **Given** DSL that eventline rejects with a `ParseError`, **When** imported, **Then** the result is `eventline-dsl-invalid` exactly as today.
2. **Given** a parser that throws an error without a numeric `line`, **When** imported, **Then** the result is an `UnexpectedError`.
3. **Given** a model that translation cannot read, **When** imported, **Then** the result is an `UnexpectedError` and nothing is thrown.
4. **Given** a document whose requirements list holds a non-object, **When** decoded directly or from a share link, **Then** the result is `document-invalid` with the message "invalid requirement in document: expected an object, found null" (the found value named by its JSON form), a new rejection where the code threw before.
5. **Given** a share link that is not base64, **When** decoded, **Then** the result is `document-unreadable`, "share link is damaged", as today; a link that decodes to a refused document gives that document's rejection instead (bytes that are not UTF-8 already become `document-unreadable`, "not JSON", because the decoder is not fatal, and stay so).
6. **Given** any other throw inside `decodeDocument`, **When** decoded, **Then** the result is an `UnexpectedError`.
7. **Given** a hand-edited draft that `project` cannot draw, **When** decoded, **Then** the result is `document-invalid`, "document draft cannot be drawn", as today.

---

### Edge Cases

- The site reads `window.localStorage` itself inside the adapter's guard, because some browsers throw on the property access when storage is blocked.
- The CLI's `--params` JSON error stays `params-invalid`, exit 1: it is the user's input.
- The site's clipboard fallback (`navigator.clipboard` blocked) stays silent: the link is already in the address bar, so nothing is lost.
- The site's eventline parser missing (the vendored script did not load) is a `ServiceError` `parser-unavailable`, shown in the import error area.
- A failure while printing (stdout closed) is out of scope.
- The decider, `project` and the feature handlers do not catch: an unexpected throw there reaches the composition root (the CLI's top-level catch, the site's window error handler), so the P0 edit loop is unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/domain/result.js` MUST keep `ok` and `fail` unchanged and add two constructors.
  `serviceError(code, message, { service, operation, retryable = false, cause })` MUST return `{ ok: false, error: { kind: 'ServiceError', code, message, service, operation, retryable, cause, details: {} } }`.
  `unexpectedError(cause)` MUST return `{ ok: false, error: { kind: 'UnexpectedError', code: 'unexpected', message: 'archline hit an unexpected error: <cause message>', cause, details: {} } }`.
  Every error kind MUST carry `kind`, `code`, `message` and `details`, so a caller that prints `code: message` works for all three.
- **FR-002**: `src/index.js` MUST export `serviceError`, `unexpectedError` and the storage adapter, because `site/` and `bin/` import only `src/index.js`.
- **FR-003**: `importEventlineDsl` MUST return `eventline-dsl-invalid` for a thrown error with a numeric `line`, and `unexpectedError` for any other throw from `parse` or from `translateEventlineModel`.
- **FR-004**: `decodeDocument` MUST reject a requirement that is not an object with `document-invalid`, MUST keep every other rejection's code and message, and MUST return `unexpectedError` for any throw it did not expect.
  `decodeShare` MUST return "share link is damaged" only for a base64 failure, and pass `decodeDocument`'s result through unchanged.
- **FR-005**: A new adapter `src/adapters/storage.js` MUST export `browserDocumentStore(getStorage, key = 'archline.document')` with `load()` and `save(doc)`.
  `load()` MUST return `ok(null)` when nothing is saved, the result of `decodeDocument` when something is, and `serviceError('storage-unavailable', ..., { service: 'browser-storage', operation: 'load' })` when reading throws.
  `save(doc)` MUST write `encodeDocument(doc)` and return `ok(undefined)`, `serviceError('storage-full', ..., { retryable: true })` for a `QuotaExceededError`, or `serviceError('storage-unavailable', ...)` for any other throw, both with `service: 'browser-storage', operation: 'save'`.
  The adapter MUST import nothing outside `src/` (the dependency test forbids packages in adapters).
- **FR-006**: `site/app.js` MUST use the storage adapter for load and save, show the notices in User Story 2 in a storage notice that persists while saves fail and clears on the next successful save, show `parser-unavailable` as a `ServiceError`, and show an `UnexpectedError` message for any uncaught error or unhandled rejection in the page (the file import handler is async).
  A failed command MUST leave the document unchanged (fail closed), as today.
- **FR-007**: `bin/archline.mjs` MUST print `code: message` on stderr for every error kind and exit 1 for `BusinessError`, 74 for `ServiceError` and 70 for `UnexpectedError` (pending owner, Q1).
  A file read that throws a Node system error (a string `code`) MUST become `serviceError('file-unreadable', 'cannot read <path>: <code>', { service: 'file-system', operation: 'read' })`; any other throw MUST reach a single top-level catch that prints the `unexpectedError` line.
- **FR-008**: Business rejections MUST keep their codes, messages, details and CLI exit code; `test/golden/behavior.json` MUST stay unchanged byte for byte.
- **FR-009**: Each changed or added exported function (`ok`, `fail`, `serviceError`, `unexpectedError`, `importEventlineDsl`, `decodeDocument`, `decodeShare`, `browserDocumentStore`) MUST carry a budget block in eventline's form (PERFORMANCE-STANDARDS.md, Annotations).
- **FR-010**: Constitution principle IV, `docs/guardrails/ARCHITECTURE.md` (Patterns, Waivers), `docs/guardrails/TEST-STRATEGY.md` and `docs/architecture/README.md` MUST state the three kinds; a new ADR MUST record the storage adapter and the exit codes.

### Key Entities

- **BusinessError**: an expected rejection of the user's input or command; unchanged.
- **ServiceError**: a port or adapter failed (file system, browser storage, parser loading); carries `service`, `operation`, `retryable` and the thrown `cause`.
- **UnexpectedError**: a throw no adapter expected, treated as a bug; carries the thrown `cause` and fails closed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every row in Current behavior has a test that failed before its fix and passes after, with the kind and code this spec names.
- **SC-002**: No CLI run in `test/cli.test.js` prints a Node stack trace, and each of the three kinds exits with its own code.
- **SC-003**: `test/golden/behavior.json` is unchanged byte for byte, and every existing test passes unchanged (194 today).
- **SC-004**: `test/dependencies.test.js` and the root `test/product-boundaries.test.js` pass.
- **SC-005**: Every function listed in FR-009 has a budget block whose CC and branch coverage come from `products/eventline/scripts/measure.js` run on the archline files, or, if it cannot measure outside eventline yet, CC counted by hand and line coverage from `node --test --experimental-test-coverage`, said so in the block.

## Assumptions

- Correlation ids and telemetry for `UnexpectedError` are waived with the other default ports while archline is a local tool with no server (pending owner, Q3).
- `retryable` is informational; nothing retries automatically (pending owner, Q4).
- A hand-edited draft that `project` cannot draw stays a `BusinessError`, because the draft is untrusted input that the codec does not shape-check (pending owner, Q2).
- No P0 function changes its code, so no bench tables are needed; `decide`, `evolve`, `project` and the feature handlers are untouched.
- Specs 001 to 004 are work records and are not edited.

## Open Questions (pending owner)

- **Q1 Exit codes.** Recommend 1 for `BusinessError` (unchanged, pinned by `test/cli.test.js`), 74 (`EX_IOERR`) for `ServiceError` and 70 (`EX_SOFTWARE`) for `UnexpectedError`, so neither collides with the usage error's exit 1.
- **Q2 A draft `project` cannot draw.** Recommend it stays `BusinessError` `document-invalid`: the draft is untrusted input the codec does not shape-check, and business rejections stay as they are.
  The one new rejection is a non-object requirement (US3 scenario 4), which throws today; recommend accepting it.
- **Q3 Correlation id and telemetry.** Recommend omitting both and extending the default-ports waiver in `docs/guardrails/ARCHITECTURE.md`, since there is no telemetry port to send them to.
- **Q4 Retry.** Recommend `retryable` as information only, with no retry loop: a local tool has nothing that recovers by waiting.
- **Q5 A missing path in the CLI.** `ENOENT`, `EISDIR` and `ENOTDIR` on a path the user typed are arguably the user's input, not an adapter failing, and the answer changes the exit code agents see (74 or 1).
  Recommend `ServiceError` `file-unreadable` for every Node system error, because the file system port is what failed and agents get one rule; the alternative is `BusinessError` `file-missing` for those three and `ServiceError` for `EACCES`, `EIO` and the rest.
- **Q6 Docs scope.** Recommend the constitution IV amendment (1.1.0 to 1.2.0) and the new ADR land in the implementation pull request, for the owner to approve there.
- **Q7 Site check.** Recommend unit tests for the storage adapter plus one Playwright or manual check of the notices with storage blocked and full; there is no site test harness today.
