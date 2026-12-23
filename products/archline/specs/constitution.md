<!--
Sync Impact Report
Version change: 1.1.0 -> 1.2.0 (principle IV expanded: ServiceError and UnexpectedError beside BusinessError; spec 006)
Renamed principles: IV. Typed Rejections -> IV. Typed Errors
Added sections: none
Removed sections: none
Deferred TODOs: none
-->

# archline Constitution

## Core Principles

### I. Pure Decision Core
Code in `src/domain/` MUST NOT read the clock, generate randomness, or touch storage, the network or the DOM.
Time and generated ids MUST arrive as explicit inputs from ports in `src/adapters/ports.js`.
Rationale: the decider and the projection run unchanged in the CLI, the browser and the tests only while they are pure.

### II. Facts In, View Derived
The archline document MUST store only facts: the imported eventline draft, recorded requirements, the `.arch` text and viewer preferences such as positions.
The architecture graph MUST NOT be stored; `project(doc)` MUST derive it.
Rationale: a stored graph drifts from the facts that produced it, and a derived one can always be explained by them.

### III. Dependencies Point Inward
`src/domain/` MUST NOT import from `src/features/`, `src/adapters/`, `site/` or `bin/`.
`src/features/` MAY import the domain only; adapters MAY import the domain and features; `site/` and `bin/` are composition roots that import `src/index.js` and the adapters they inject, such as the eventline parser.
No two modules MAY import each other.
Rationale: the inward direction keeps business decisions free of transport and storage details and lets each layer be tested alone.

### IV. Typed Errors
A business rejection MUST be returned as `{ ok: false, error: { kind: 'BusinessError', code, message, details } }`, never thrown.
A failing port or adapter, such as the file system or a parser that did not load, MUST be returned as a `ServiceError` carrying `service`, `operation`, `retryable` and the thrown `cause`.
A throw no adapter expected MUST become an `UnexpectedError` (`code: 'unexpected'`) where a `try` already is or at a composition root, and the caller MUST fail closed.
Every error kind MUST carry `kind`, `code`, `message` and `details`.
Exceptions MAY signal programmer errors only, such as a malformed module definition.
Every document, share link or file input MUST pass `decodeDocument` before use.
Rationale: callers can show and test every rejection, a bug is never blamed on the user's input, and untrusted input never reaches the decider unchecked.

### V. Behavior Pinned by Scenarios
Observable engine behavior MUST be covered by golden scenarios in `test/golden/` and Given/When/Then tests for each command, including rejections.
A change that alters a golden MUST list each difference in its pull request, marked intended.
Restructuring MUST leave goldens unchanged.
Rationale: archline's value is that the same facts always give the same architecture.

### VI. eventline States, archline Adds
archline MUST draw what the eventline model states and add only what non-functional requirements force, and every added component MUST trace to the requirement or `.arch` statement that caused it.
archline MUST use `eventline-axi` pinned to an exact version and MUST NOT fork its parser; the vendored browser bundle MUST be tested to parse exactly as the pinned package does.
Rationale: one notation, one parser and traceable additions are what let the productline tools work together.

## Additional Constraints

The runtime is plain ES modules on Node 22 or later with `eventline-axi` as the only runtime dependency.
There is no server, hosted storage or AI provider in the product; the default-ports waiver in `docs/guardrails/ARCHITECTURE.md` applies until that changes.
The disclosure check in `.github/workflows/ci.yml` MUST scan `site/` and `src/` and MUST stay a required check on `mvp`.
Docs MUST use one sentence per line and MUST NOT use em dashes.

## Development Workflow

Work starts from a GitHub issue and runs through specflow, with artifacts in `specs/NNN-<slug>/`.
`mvp` accepts changes only through pull requests, each closing its issue.
A change to structure, boundaries, the document format or a dependency MUST add or update an ADR in `docs/adr/`.
Every pull request MUST pass `node --test` and the disclosure check.
After accepted work that changes a stable decision, `docs-steward maintain` MUST run.

## Governance

This constitution supersedes conflicting local habits, but not the owner's global agent instructions or the shared architecture guide.
Amendments require a pull request that states the motivation and the affected principles.
The version follows semantic versioning: MAJOR for a removed or redefined principle, MINOR for a new or expanded principle, PATCH for wording.
Compliance is reviewed at pull request time; a deviation MUST be justified in the pull request and approved by the owner.
Runtime guidance lives in `docs/guardrails/ARCHITECTURE.md` and `docs/architecture/README.md`.

**Version**: 1.2.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-22
