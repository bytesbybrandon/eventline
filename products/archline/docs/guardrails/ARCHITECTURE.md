# Architecture Guardrail: archline

## Boundaries

- `src/domain/` (pure): decider (`decide`, `evolve`, `initialState`), requirement catalogue (param smart constructors + graph rules), graph helpers, projection (`project`, `metrics`), typed results. No DOM, storage, network, clock or randomness.
- `src/features/`: application handlers. Stamp commands from the clock and id ports, run the injected decider, fold its events. Viewer preferences (positions) live here, outside the decider.
- `src/adapters/`: eventline translation slice, document codec (storage/share/file boundary), default clock and UUIDv7 id adapters.
- `site/` (browser UI) and `bin/` (CLI) are composition roots: they wire ports and call `src/index.js` only.

## Patterns

- The document is decider state: mode, imported draft, recorded requirements, positions. The architecture graph is never stored; `project(doc)` derives it.
- Rules find nodes by `role`, never by parsing ids. Ids are deterministic keys, so the same facts give the same ids and saved positions survive replay.
- Business rejections are `{ ok: false, error: { kind: 'BusinessError', code, message, details } }`, never exceptions.
- Requirement events are named `entity[-qualifier]-verb`, one concept per segment (`architecture-faulttolerance-required`).
- Documents from storage, share links or files pass `decodeDocument` (shape, version, params) before use.

## Forbidden

- No AI/provider calls in MVP.
- No hosted storage/auth/network dependency for core flows.
- No forked copy of eventline parser; use `eventline-axi`.
- No I/O, clock or randomness in `src/domain/`.
- No code eval on imported DSL/model/document.

## Waivers

- Default ports: only clock and id ports exist (plus the document codec at the storage boundary). Telemetry, logger, event bus, feature flags, health and alerts are waived while archline is a local static tool with no server. Revisit when it gains a server or hosted storage. (Owner approved 2026-12-15.)
- Caller scope on the storage port is waived: one local user, browser storage only. Revisit with hosted storage.
