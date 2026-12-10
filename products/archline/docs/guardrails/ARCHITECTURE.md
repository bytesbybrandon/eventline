# Architecture Guardrail: archline

## Boundaries

- `domain/` (pure): ArchState, Node/Edge/Group types, RequirementEvent types, reducer rules, mapping rules. No DOM, no storage, no network.
- `dsl/`: parse/serialize arch DSL and canonical JSON; import eventline model via `eventline-axi`. No UI.
- `app/` (browser UI): editor/diagram, event panel, import/export/share, localStorage. Calls domain/dsl only.
- `cli/` (later): wraps domain/dsl; no UI.

## Patterns

- Deterministic reducer: `reduce(state, event) -> state`. Same input => same output.
- Canonical model is JSON `ArchState`; DSL is derived view/import-export format.
- Requirement events named `{aggregate}(-fragment)*-{past-tense-verb}`.
- Source trace refs from arch nodes to eventline entity ids/names.

## Forbidden

- No AI/provider calls in MVP.
- No hosted storage/auth/network dependency for core flows.
- No forked copy of eventline parser; use `eventline-axi`.
- No hidden mutable global state in reducer.
- No code eval on imported DSL/model.
