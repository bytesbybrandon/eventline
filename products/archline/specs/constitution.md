<!--
Sync Impact Report
Version change: 2.2.0 -> 2.3.0 (spec 013: principle III widens bin/, the archline-axi CLI, to import its own bin/ files and eventline-axi/node, read a model and its .arch sidecar, write the export -o file and build documents with decodeDocument; the package the app imports is named archline-axi)
Previous change: 2.1.0 -> 2.2.0 (spec 010 phase 5: principles III and VI and Additional Constraints drop the retired site/ and its vendored bundles; the app pins eventline-axi exactly as the engine does)
Earlier change: 2.0.0 -> 2.1.0 (spec 010 phase 1: principle III adds the browser app in app/ beside site/ as a composition root; Additional Constraints say the app's UI packages are not engine runtime dependencies and the disclosure check scans app/)
Before that: 1.2.0 -> 2.0.0 (spec 009: principle II redefined, the facts are the .arch text, the imported eventline model, positions and the timeline, with requirements gone; principle III allows @productline/kernel in the domain; principle VI traces components to the model or a .arch statement; the runtime dependencies are eventline-axi and @productline/kernel)
Renamed principles: none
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
The archline document MUST store only facts: the `.arch` text, the imported eventline model, viewer preferences such as positions, and the timeline of changes (`history`).
A timeline entry records what one change did to the view at that moment, computed from the views before and after it, so it cannot be derived later and is a fact.
The architecture graph and every field the `.arch` text decides MUST NOT be stored; `project(doc)` and the text MUST derive them.
Rationale: a stored graph drifts from the facts that produced it, and a derived one can always be explained by them.

### III. Dependencies Point Inward
`src/domain/` MUST NOT import from `src/features/`, `src/adapters/`, `app/` or `bin/`, and MAY import no package but `@productline/kernel`, which is pure.
`src/features/` MAY import the domain only; adapters MAY import the domain and features; `app/` and `bin/` are composition roots that import `src/index.js` and the adapters they inject, such as the eventline parser; `app/` reaches it only through the package name `archline-axi` (ADR-0021).
`bin/`, the archline-axi CLI, MAY also import its own `bin/` files and `eventline-axi/node`, read a model and its `.arch` sidecar, write the file `export -o` names, and build documents with `decodeDocument` from them (ADR-0024).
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
archline MUST draw what the eventline model states and add only what `.arch` statements force, and every added component MUST trace to the model or the `.arch` statement that caused it.
archline MUST use `eventline-axi` and `@productline/kernel` pinned to exact versions and MUST NOT fork them; the browser app MUST pin `eventline-axi` exactly as the engine does, checked by a test.
Rationale: one notation, one parser and traceable additions are what let the productline tools work together.

## Additional Constraints

The runtime is plain ES modules on Node 22 or later with `eventline-axi` and `@productline/kernel` as the only runtime dependencies.
The browser app's own UI packages in `app/package.json`, such as React, are not runtime dependencies of the engine.
There is no server, hosted storage or AI provider in the product; the default-ports waiver in `docs/guardrails/ARCHITECTURE.md` applies until that changes.
The disclosure check in `.github/workflows/ci.yml` MUST scan `app/` and `src/` and MUST stay a required check on `mvp`.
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

**Version**: 2.3.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-25
