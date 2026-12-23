# Feature Specification: Typed service and unexpected errors

**Feature Directory**: `specs/006-typed-errors`

**Created**: 2026-12-22

**Status**: Approved by the owner 2026-12-22 (decisions recorded under Owner decisions)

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
| site load | `localStorage.getItem` throws (storage blocked) | uncaught in the top-level `loadInitial()` call (`site/app.js` line 264), so the first render never runs (fix owned by spec 007; 006 only reports it) |
| site save | `localStorage.setItem` throws (quota, private mode) | swallowed; the user is never told the model is not saved (owned by spec 007) |
| site, any handler | an uncaught error or an unhandled rejection | lost in the console; the page shows nothing |
| site eventline import | the vendored parser did not load | `BusinessError`-styled text "eventline parser not loaded" |

A real eventline `ParseError` carries a numeric `line`; the `TypeError` above carries none.
`parse` throws only `ParseError` in the pinned `eventline-axi` 1.22.0 (`products/archline/node_modules`), the workspace's 1.28.1 and the vendored bundle; their plain `Error` throws are in `check`, `render` and the folder loader, which archline does not call.
No recording in `test/golden/behavior.json` holds a rejection.

## Scope split with spec 007

Spec 007 owns the document store (`src/adapters/document-store.js`: `load` and `save` returning results, `storage-full` and `storage-unavailable` as `ServiceError`) and the site's storage warning.
This spec owns the error types (`serviceError`, `unexpectedError` in `result.js`), the codec and import fixes, the CLI exit codes and top-level catch, and the site's catch for uncaught errors and unhandled rejections.
This spec adds no storage adapter.
The two site storage rows above stay in the table as context; their tests and fixes belong to 007.
Until 007 lands, a blocked storage on load reaches the site's new uncaught-error handler and is shown as an `UnexpectedError`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The CLI says which kind of failure happened (Priority: P1)

An architect or an agent running the CLI can tell from the exit code and the first line on stderr whether their input was refused, the file system failed, or archline has a bug.

**Why this priority**: Agents drive the CLI; a stack trace with exit 1 looks the same as a business rejection.

**Independent Test**: Spawn the CLI on a missing file, a directory, a business rejection and a forced throw, and read the exit code and stderr.

**Acceptance Scenarios**:

1. **Given** a path that does not exist, **When** `view`, `apply --state` or `import-eventline` reads it, **Then** the CLI exits 74 (FR-007) and prints one line `file-unreadable: cannot read <path>: ENOENT`, with no stack trace.
2. **Given** a directory as the path, **When** the CLI reads it, **Then** it exits 74 and prints `file-unreadable: cannot read <path>: EISDIR`.
3. **Given** a business rejection (an unknown requirement, a document of another version), **When** the CLI runs, **Then** it exits 1 and prints `<code>: <message>` exactly as today.
4. **Given** any throw that no adapter expected, **When** the CLI runs, **Then** it exits 70 and prints `unexpected: archline hit an unexpected error: <message>`, and prints nothing on stdout.

---

### User Story 2 - The site shows a failure instead of hiding it (Priority: P1)

An architect using the site sees a message when archline fails, instead of a page that silently stops responding.

**Why this priority**: Today an uncaught error or a rejected promise in a handler (the file import handler is async) leaves the page in an unknown state with nothing shown.

**Independent Test**: In a browser (Playwright), throw from a handler and reject a promise, and read the status line; remove `window.eventline` and import DSL.

**Acceptance Scenarios**:

1. **Given** the page is open, **When** any handler throws an error no adapter expected, **Then** the status line reads "archline hit an unexpected error: <message>".
2. **Given** the page is open, **When** a promise rejects with nothing to catch it, **Then** the status line reads the same `UnexpectedError` message.
3. **Given** the vendored eventline parser did not load, **When** the user imports DSL, **Then** the import error area shows "eventline parser not loaded" from a `ServiceError` `parser-unavailable`, and the document is unchanged.
4. **Given** a failed command, **When** it is shown, **Then** the document is unchanged (fail closed), as today.

The storage notices (blocked, full, unavailable) are spec 007's.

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
6. **Given** any other throw inside `decodeDocument`, **When** decoded, **Then** the result is an `UnexpectedError` (a guard: once scenario 8 is fixed, no JSON input is known to reach it, so it has no test).
7. **Given** a hand-edited draft that `project` cannot draw, **When** decoded, **Then** the result is `document-invalid`, "document draft cannot be drawn", as today.
8. **Given** a requirement named after an `Object.prototype` member (`constructor`, `toString`, `__proto__`), **When** decoded, **Then** the result is `document-invalid`, "invalid requirement in document: <name>"; the name lookup checks own keys only (today the lookup finds the inherited member and throws).

---

### Edge Cases

- The CLI's `--params` JSON error stays `params-invalid`, exit 1: it is the user's input.
- The site's clipboard fallback (`navigator.clipboard` blocked) stays silent: the link is already in the address bar, so nothing is lost.
- The site's eventline parser missing (the vendored script did not load) is a `ServiceError` `parser-unavailable`, shown in the import error area.
- Every file-system error in the CLI, including a missing path (`ENOENT`), is a `ServiceError` `file-unreadable`, exit 74; the CLI's `.dsl` input stays a direct file read.
- `retryable` is information only; nothing retries.
- A failure while printing (stdout closed) is out of scope.
- The decider, `project` and the feature handlers do not catch: an unexpected throw there reaches the composition root (the CLI's top-level catch, the site's window error and unhandled rejection handlers), so the P0 edit loop is unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/domain/result.js` MUST keep `ok` and `fail` unchanged and add two constructors.
  `serviceError(code, message, { service, operation, retryable = false, cause })` MUST return `{ ok: false, error: { kind: 'ServiceError', code, message, service, operation, retryable, cause, details: {} } }`.
  `unexpectedError(cause)` MUST return `{ ok: false, error: { kind: 'UnexpectedError', code: 'unexpected', message: 'archline hit an unexpected error: <cause message>', cause, details: {} } }`.
  Every error kind MUST carry `kind`, `code`, `message` and `details`, so a caller that prints `code: message` works for all three.
- **FR-002**: `src/index.js` MUST export `serviceError` and `unexpectedError`, because `site/` and `bin/` import only `src/index.js`.
- **FR-003**: `importEventlineDsl` MUST return `eventline-dsl-invalid` for a thrown error with a numeric `line`, and `unexpectedError` for any other throw from `parse` or from `translateEventlineModel`.
- **FR-004**: `decodeDocument` MUST reject a requirement that is not an object with `document-invalid`, MUST keep every other rejection's code and message, and MUST return `unexpectedError` for any throw it did not expect.
  `decodeShare` MUST return "share link is damaged" only for a base64 failure, and pass `decodeDocument`'s result through unchanged.
- **FR-005**: Moved to spec 007 (the document store); this spec adds no storage adapter.
- **FR-006**: `site/app.js` MUST show `parser-unavailable` as a `ServiceError`, and MUST show the `UnexpectedError` message in the status line for any uncaught error or unhandled rejection in the page (the file import handler is async), with both listeners registered before the first load runs.
  A failed command MUST leave the document unchanged (fail closed), as today.
- **FR-007**: `bin/archline.mjs` MUST print `code: message` on stderr for every error kind and exit 1 for `BusinessError`, 74 (`EX_IOERR`) for `ServiceError` and 70 (`EX_SOFTWARE`) for `UnexpectedError`.
  A file read that throws a Node system error (a string `code`) MUST become `serviceError('file-unreadable', 'cannot read <path>: <code>', { service: 'file-system', operation: 'read' })`; any other throw MUST reach a single top-level catch that prints the `unexpectedError` line.
- **FR-008**: Business rejections MUST keep their codes, messages, details and CLI exit code; `test/golden/behavior.json` MUST stay unchanged byte for byte.
- **FR-009**: Each changed or added exported function (`ok`, `fail`, `serviceError`, `unexpectedError`, `importEventlineDsl`, `decodeDocument`, `decodeShare`) MUST carry a budget block in eventline's form (PERFORMANCE-STANDARDS.md, Annotations).
- **FR-010**: Constitution principle IV, `docs/guardrails/ARCHITECTURE.md` (Patterns, Waivers), `docs/guardrails/TEST-STRATEGY.md` and `docs/architecture/README.md` MUST state the three kinds; a new ADR (number left as ADR-00XX, assigned at merge) MUST record the three kinds and the CLI exit codes; the default-ports waiver MUST be extended to correlation ids and telemetry.

### Key Entities

- **BusinessError**: an expected rejection of the user's input or command; unchanged.
- **ServiceError**: a port or adapter failed (file system, parser loading; browser storage in spec 007); carries `service`, `operation`, `retryable` and the thrown `cause`.
- **UnexpectedError**: a throw no adapter expected, treated as a bug; carries the thrown `cause` and fails closed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every row in Current behavior that this spec owns has a test that failed before its fix and passes after, with the kind and code this spec names.
- **SC-002**: No CLI run in `test/cli.test.js` prints a Node stack trace, and each of the three kinds exits with its own code.
- **SC-003**: `test/golden/behavior.json` is unchanged byte for byte, and every existing test passes unchanged (194 today).
- **SC-004**: `test/dependencies.test.js` and the root `test/product-boundaries.test.js` pass.
- **SC-005**: Every function listed in FR-009 has a budget block whose CC is counted by hand and whose branch coverage comes from `node --test --experimental-test-coverage --test-reporter=lcov`, each labelled as such in the block.

## Assumptions

- Correlation ids and telemetry for `UnexpectedError` are waived with the other default ports while archline is a local tool with no server (owner, decision 6).
- `retryable` is informational; nothing retries automatically (owner, decision 7).
- A hand-edited draft that `project` cannot draw stays a `BusinessError`, because the draft is untrusted input that the codec does not shape-check (owner, decision 5).
- No P0 function changes its code, so no bench tables are needed; `decide`, `evolve`, `project` and the feature handlers are untouched.
- Specs 001 to 004 are work records and are not edited.

## Owner decisions (2026-12-22)

- **Q1 Exit codes.** 1 for `BusinessError`, 74 (`EX_IOERR`) for `ServiceError`, 70 (`EX_SOFTWARE`) for `UnexpectedError`.
- **Q2 A draft `project` cannot draw.** It stays `BusinessError` `document-invalid`; the new rejection for a non-object requirement is accepted.
- **Q3 Correlation id and telemetry.** Omitted; the default-ports waiver in `docs/guardrails/ARCHITECTURE.md` is extended to cover them.
- **Q4 Retry.** `retryable` is information only.
- **Q5 A missing path in the CLI.** Every file-system error, a missing file included, is `ServiceError` `file-unreadable`, exit 74.
- **Q6 Docs scope.** The constitution amendment (1.1.0 to 1.2.0) and the ADR ship in the implementation pull request; the ADR number stays ADR-00XX until merge.
- **Q7 Site check.** One Playwright check of the uncaught-error and unhandled-rejection handlers and of `parser-unavailable`; the storage notices and their check are spec 007's.
- Decisions 1, 3, 9, 10 and 11 of the same review belong to specs 005 and 007 and do not change this spec.
