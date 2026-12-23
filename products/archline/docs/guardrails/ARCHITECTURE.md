# Architecture Guardrail: archline

## Boundaries

- `src/domain/` (pure): decider (`decide`, `evolve`, `initialState`), one slice per command in `src/domain/commands/` with its scenarios in `test/commands/` under the same name (ADR-0014), requirement catalogue (param smart constructors + graph rules), graph helpers, projection (`project`, `metrics`), typed results, style vocabulary (`style.js`), draft keys (`keys.js`), and the `.arch` text language (`arch/`: lexer, modules `style` and `deploy`, line edits). No DOM, storage, network, clock or randomness.
- `src/features/`: application handlers. Stamp commands from the clock and id ports, run the injected decider, fold its events. Viewer preferences (positions) live here, outside the decider.
- `src/kernel/` (pure, temporary): the shared extension shapes until eventline's kernel package is published (ADR-0010).
- `src/adapters/`: eventline translation slice, document codec (storage/share/file boundary), document store (web storage and files, backends injected), default clock and UUIDv7 id adapters.
- `site/` (browser UI) and `bin/` (CLI) are composition roots: they call `src/index.js` and wire the adapters they inject, such as the eventline parser.

## Patterns

- The document is decider state: the `.arch` text, the imported draft, recorded requirements and positions. Style, groupings and counts are derived from the text and never saved; the architecture graph is never stored; `project(doc)` derives it (ADR-0008).
- Only `src/domain/graph.js` changes `g.nodes` and `g.edges` (`addNode`, `addEdge`, `dropEdges`, `dropNode`, `dropping`), so its index of nodes and edges cannot drift; `test/scaling.test.js` enforces it (spec 005).
- Rules find nodes by `role`, never by parsing ids. Ids are deterministic keys, so the same facts give the same ids and saved positions survive replay.
- Business rejections are `{ ok: false, error: { kind: 'BusinessError', code, message, details } }`, never exceptions.
- A failing port or adapter returns a `ServiceError` (`service`, `operation`, `retryable`, `cause`); a throw no adapter expected becomes an `UnexpectedError` (`code: 'unexpected'`) only where a `try` already is or at a composition root, and the caller fails closed (ADR-0012).
- The CLI exits 1 for `BusinessError`, 74 for `ServiceError` and 70 for `UnexpectedError`.
- Requirement events are named `entity[-qualifier]-verb`, one concept per segment (`architecture-faulttolerance-required`).
- Documents from storage, share links or files pass `decodeDocument` (shape, version, params) before use, and are written with `encodeDocument`.
- Saved documents are loaded and saved only through the document store (`webDocumentStore` in the site, `fileDocumentStore` in the CLI); `test/ports.test.js` checks the wiring.
- Every port has one contract suite in `test/contracts/` (safety layer for every adapter and double, opt-in capability layer); a new adapter or double runs through it (ADR-0013).

## Forbidden

- No AI/provider calls in MVP.
- No hosted storage/auth/network dependency for core flows.
- No forked copy of eventline parser; use `eventline-axi`.
- No I/O, clock or randomness in `src/domain/`.
- No code eval on imported DSL/model/document.

## Layer rules

`test/dependencies.test.js` enforces them: kernel imports nothing in `src/`; domain imports domain and kernel; features import features and domain; adapters import adapters, features, domain and kernel; `src/index.js` imports any layer; `bin/` and `site/` import `src/index.js` only, plus the eventline parser they inject (and Node built-ins in `bin/`). No import cycle between files or between folders under `src/`.

## Waivers

- Default ports: only the clock, id and document store ports exist (plus the document codec at the storage boundary). Telemetry, logger, event bus, feature flags, health and alerts are waived while archline is a local static tool with no server. Revisit when it gains a server or hosted storage. (Owner approved 2026-12-15.)
  The waiver also covers the correlation id and telemetry the shared guide asks for on `UnexpectedError` and on the document store's `ServiceError`. (Owner approved 2026-12-22, specs 006 and 007.)
- Caller scope on the document store port is waived: one local user, browser storage and local files. Revisit with hosted storage. (Owner approved 2026-12-22, spec 007.)
