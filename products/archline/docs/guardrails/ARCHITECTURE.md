# Architecture Guardrail: archline

## Boundaries

- `src/domain/` (pure): decider (`decide`, `evolve`, `initialState`), requirement catalogue (param smart constructors + graph rules), graph helpers, projection (`project`, `metrics`), typed results. No DOM, storage, network, clock or randomness.
- `src/features/`: application handlers. Stamp commands from the clock and id ports, run the injected decider, fold its events. Viewer preferences (positions) live here, outside the decider.
- `src/arch/` (pure): the `.arch` text language: lexer, modules (`style`, `deploy`) and line edits.
- `src/kernel/` (pure, temporary): the shared extension shapes until eventline's kernel package is published (ADR-0010).
- `src/adapters/`: eventline translation slice, document codec (storage/share/file boundary), default clock and UUIDv7 id adapters.
- `site/` (browser UI) and `bin/` (CLI) are composition roots: they call `src/index.js` and wire the adapters they inject, such as the eventline parser.

## Patterns

- The document is decider state: the `.arch` text, the imported draft, recorded requirements and positions. Style, groupings and counts are derived from the text and never saved; the architecture graph is never stored; `project(doc)` derives it (ADR-0008).
- Rules find nodes by `role`, never by parsing ids. Ids are deterministic keys, so the same facts give the same ids and saved positions survive replay.
- Business rejections are `{ ok: false, error: { kind: 'BusinessError', code, message, details } }`, never exceptions.
- Requirement events are named `entity[-qualifier]-verb`, one concept per segment (`architecture-faulttolerance-required`).
- Documents from storage, share links or files pass `decodeDocument` (shape, version, params) before use, and are written with `encodeDocument`.

## Forbidden

- No AI/provider calls in MVP.
- No hosted storage/auth/network dependency for core flows.
- No forked copy of eventline parser; use `eventline-axi`.
- No I/O, clock or randomness in `src/domain/`.
- No code eval on imported DSL/model/document.

## Known violations

- Dependency direction (constitution principle III), carried over from the Dyad engine and fixed in issue #4: `src/domain/decider.js` imports `src/arch/`; `src/arch/groupings.js` imports `src/adapters/eventline.js`; `src/arch/modules/` import `src/domain/graph.js` while the domain imports `src/arch/`.

## Waivers

- Default ports: only clock and id ports exist (plus the document codec at the storage boundary). Telemetry, logger, event bus, feature flags, health and alerts are waived while archline is a local static tool with no server. Revisit when it gains a server or hosted storage. (Owner approved 2026-12-15.)
- Caller scope on the storage port is waived: one local user, browser storage only. Revisit with hosted storage.
