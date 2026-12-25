# Architecture Guardrail: archline

## Boundaries

- `src/domain/` (pure): decider (`decide`, `evolve`, `initialState`), one slice per command in `src/domain/commands/` with its scenarios in `test/commands/` under the same name (26 commands, ADR-0014), graph helpers, projection steps (`project`, `metrics`; data, compute, ops, availability, tenancy, CDN, failure and flow), the timeline (`history.js`), typed results, draft keys (`keys.js`, the only maker of keys), and the `.arch` text language (`arch/`: lexer, the extension on `@productline/kernel`, modules `style`, `deploy`, `data`, `ops` and `flow`, rules, line edits).
  No DOM, storage, network, clock or randomness.
- `src/features/`: application handlers.
  Stamp commands from the clock and id ports, run the injected decider, fold its events.
  Viewer preferences (positions) live here, outside the decider.
- `src/adapters/`: eventline translation slice, document codec (storage/share/file boundary), document store (web storage, backend injected), default clock and UUIDv7 id adapters.
- `bin/` (the archline-axi CLI, ADR-0024) is a composition root: it calls `src/index.js`, reads the model through `eventline-axi/node` and its `.arch` sidecar, injects the eventline parser, and writes only the `export -o` file.
- `app/` (the browser app, AGPL-3.0-only, ADR-0021) is a composition root too: it reaches the engine only through the package name `archline-axi`, from `app/src/lib/archline.ts` and `app/src/lib/engine.ts`, and may import its own UI packages (React, Vite, Tailwind CSS, shadcn/ui).

## Patterns

- The document is decider state: the `.arch` text, the imported model's source (translated into the draft when opened), positions and the timeline (format 7: `version`, `arch`, the model's `source` text, `positions` and `history`; ADR-0019 and ADR-0020).
  Every choice is an `.arch` line (ADR-0016); the fields the text decides are derived from it and never saved; the architecture graph is never stored; `project(doc)` derives it (ADR-0008).
- Only `src/domain/graph.js` changes `g.nodes`, `g.edges` and `g.groups` (`addNode`, `addEdge`, `dropEdges`, `dropNode`, `addGroup`, `replaceGraph`), so its index of nodes and edges cannot drift; `test/scaling.test.js` enforces it (spec 005, extended to groups in spec 009).
- Rules find nodes by `role`, never by parsing ids.
  Ids are deterministic keys, so the same facts give the same ids and saved positions survive replay.
- Business rejections are `{ ok: false, error: { kind: 'BusinessError', code, message, details } }`, never exceptions.
- A failing port or adapter returns a `ServiceError` (`service`, `operation`, `retryable`, `cause`); a throw no adapter expected becomes an `UnexpectedError` (`code: 'unexpected'`) only where a `try` already is or at a composition root, and the caller fails closed (ADR-0012).
- The CLI exits 1 for `BusinessError` and a model or `.arch` text with an error, 2 for a bad command line, 74 for a file it cannot read or write and 70 for `UnexpectedError` (spec 013 FR-012).
- Events are named `architecture-<what>-<verb>`, one concept per segment (`architecture-store-set`, `architecture-deadletter-set`, `architecture-responsetime-set`; spec 009 B7).
- Documents from storage, share links or files pass `decodeDocument` (shape, version, `.arch` text, timeline entries, and the model's source translated again by the injected eventline parser) before use, and are written with `encodeDocument`.
- The app loads and saves documents only through `webDocumentStore`; `test/ports.test.js` checks the wiring.
  The CLI never reads a saved document: it builds one with `decodeDocument` from the model and its `.arch` text after `parseArch` accepts the text with the model's names (ADR-0024).
- Every port has one contract suite in `test/contracts/` (safety layer for every adapter and double, opt-in capability layer); a new adapter or double runs through it (ADR-0013).

## Forbidden

- No AI/provider calls in MVP.
- No hosted storage/auth/network dependency for core flows.
- No forked copy of eventline parser; use `eventline-axi`.
- No I/O, clock or randomness in `src/domain/`.
- No code eval on imported DSL/model/document.

## Layer rules

`test/dependencies.test.js` enforces them: domain imports domain and the `@productline/kernel` package only (ADR-0015); features import features and domain; adapters import adapters, features and domain; `src/index.js` imports any layer; `bin/` imports `src/index.js` and its own files, plus `eventline-axi/parser`, `eventline-axi/node` and Node built-ins; no `app/src` file imports an engine file by path or an `archline-axi/<subpath>`, and none leaves `app/`.
No import cycle between files or between folders under `src/`.

## Waivers

- Default ports: only the clock, id and document store ports exist (plus the document codec at the storage boundary).
  Telemetry, logger, event bus, feature flags, health and alerts are waived while archline is a local static tool with no server.
  Revisit when it gains a server or hosted storage.
  (Owner approved 2026-12-15.)
  The waiver also covers the correlation id and telemetry the shared guide asks for on `UnexpectedError` and on the document store's `ServiceError`. (Owner approved 2026-12-22, specs 006 and 007.)
- Caller scope on the document store port is waived: one local user, browser storage and local files.
  Revisit with hosted storage.
  (Owner approved 2026-12-22, spec 007.)
