# Requirements: archline

MoSCoW. Must cap: 5. Every Must maps to a use case and names its verification method.

## Functional

| ID | Requirement | MoSCoW | Use case | Verify |
|----|-------------|--------|----------|--------|
| R1 | App loads the baseline architecture for the current style (client, API, store) when no model is loaded; user can reset to baseline. | Must | UC-1 | test |
| R2 | User can apply deterministic requirement events with params; a pure decider records them and the architecture is projected from the recorded facts, so the same facts always give the same architecture; the timeline records applied events. MVP event set: `architecture-users-grown`, `architecture-latency-increased`, `architecture-faulttolerance-required`, `architecture-availabilitytarget-set`, `architecture-trafficburst-detected` (params validated). | Must | UC-2 | test |
| R3 | User can import an eventline DSL model and generate an arch draft with source refs to eventline entities. | Must | UC-3 | test |
| R4 | User can select arch nodes to see linked eventline entities and select eventline entities to highlight linked arch nodes. | Must | UC-4 | demo |
| R5 | User can persist model in browser localStorage and share/reload full model via hash link or file export/import without hosted storage. | Must | UC-5 | test |
| R6 | User can drag nodes and toggle snap on/off; auto-layout is available for generated drafts. | Should | UC-1 | demo |
| R7 | Support additional events `architecture-data-volume-grown` and `architecture-integration-added`. | Could | UC-2 | test |
| R8 | Export diagram as SVG/PNG. | Could | UC-5 | demo |
| R9 | AI suggestion seam/interface (no provider, no key). | Won't | UC-2 | test |

Must count: 5 of 5.

## Non-functional

Every item frozen or explicitly deferred with reason. No TBDs.

- Performance: Primary flows (load baseline, apply event, import model) complete in under 200 ms for models up to 200 nodes on a 2024 laptop browser; reducer O(n) in nodes/edges per event. Measured by automated test/benchmark.
- Security: No auth, no server, no secrets. All data stays in browser unless user exports/shares. Imported DSL treated as untrusted input (parse/validate only, no code eval). Threat surface: XSS via imported text/rendered labels.
- Privacy: Data inventory: architecture/eventline model content and applied events stored in browser localStorage only; no analytics, no network transmission, no server storage. User controls export/share.
- Accessibility: MVP target WCAG 2.1 AA basics for keyboard/focus/labels/contrast on controls and panels; canvas drag has keyboard-accessible alternative actions (add/select/apply). Full canvas-screenreader parity deferred with reason: diagram canvas semantics complex for MVP.
- Globalization: English UI only; UTF-8 model content; timestamps/IDs locale-neutral. Localization deferred with reason: no user demand for MVP.
- Compliance: No PII collected, no payments, no regulated data. GDPR/SOC2/HIPAA deferred as not applicable for local-only MVP.
- Protocols: Browser-local app. File format: JSON model + `.dsl`/text import. Share link carries the facts-only document in the URL hash (base64, up to 32k characters); no backend API/sync protocol. No WebSocket.
- Observability: Console error logging for parse/import/reducer failures; validation errors shown in UI. No telemetry backend. Metrics/traces deferred with reason: no hosted runtime in MVP.
