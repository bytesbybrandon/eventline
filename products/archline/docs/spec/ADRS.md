# ADRs: archline

One entry per irreversible decision. Superseded, never edited.

## ADR-1: New repo, compose eventline-axi

- Context: Need arch tool connected to eventline without turning eventline into C4 tool.
- Options: (A) new repo depending on `eventline-axi`; (B) fork/copy eventline; (C) add arch mode inside eventline.
- Decision: A. New `archline` repo; depend on `eventline-axi` for parse/validate/model; copy small app-shell patterns only.
- Consequence: Two repos/version bumps; lowest drift, preserves eventline scope.

## ADR-2: Deterministic reducer, no AI in MVP

- Context: Requirement events must mutate architecture predictably and be testable.
- Options: (A) pure deterministic reducer with param rules; (B) AI-generated mutations; (C) hybrid.
- Decision: A now, with AI seam interface later (BYOK/webllm). No keys.
- Consequence: Limited expressiveness but reproducible/testable; AI can layer later.

## ADR-3: Browser-local persistence and link sharing

- Context: MVP must work without hosted storage/auth.
- Options: (A) localStorage + hash/file share; (B) hosted DB/sync; (C) P2P realtime.
- Decision: A for MVP.
- Consequence: No realtime collab; link size limits; export fallback required.

## ADR-4: Canonical JSON model, DSL as first-class view

- Context: Need deterministic reducer + share + future DSL.
- Options: (A) JSON canonical, DSL parse/serialize; (B) DSL-only canonical text; (C) opaque binary.
- Decision: A. Canonical `ArchState` JSON; arch DSL generated/parsed; eventline DSL imported via eventline-axi.
- Consequence: Extra serializer work; easy testing/replay/migration.

## ADR-5: C4-ish but not C4-tethered

- Context: Users vary; interviews need speed.
- Options: (A) strict C4 model; (B) C4-ish flexible types; (C) freeform only.
- Decision: B. Typed nodes/groups available, not required; labels freeform.
- Consequence: Less formal validation; better usability.

## ADR-6: Event naming contract

- Context: Architecture mutations must align with eventline/event-modeling language.
- Options: (A) `{aggregate}(-fragment)*-{past-tense-verb}`; (B) ad hoc names.
- Decision: A. Aggregate `architecture` for MVP (e.g. `architecture-users-grown`).
- Consequence: Consistent naming; some names less "domain" but clear.
