# STATE: archline

Current: phase 5, iteration 0, milestone M1. Greenfield.

Done:

- Phase 1: `docs/project/BRIEF.md`, `docs/project/DEMO-SCHEDULE.md`, `STATE.md`. Owner approved 2026-12-09. Gate passed 2026-12-09.
- Phase 2: `docs/project/PERSONAS.md`, `docs/project/USE-CASES.md`. Gate passed 2026-12-09.
- Phase 3: `docs/spec/REQUIREMENTS.md`, `docs/spec/BACKLOG.md`, `docs/spec/ADRS.md`. Gate passed 2026-12-09.
- M0: `.lavish/m0-mock.html` shown. Owner feedback "looks good" (lavish, 2026-12-09). Decision: continue.
- Phase 4: `docs/design/EVENT-MODEL.md`, `docs/design/DESIGN.md`, `docs/guardrails/ARCHITECTURE.md`, `docs/guardrails/FRONTEND.md`. Gate passed 2026-12-09.
- S1 merged (local): baseline/reducer/UI baseline, CI run 1 (local node --test 2026-12-09).
- S2 merged (local): deterministic req-event reducer+timeline/replay, CI run 1 (local node --test 2026-12-09).
- S3 merged (local): eventline DSL import/mapping + source refs, CI run 1 (local node --test 2026-12-09).
- S4 merged (local): trace panel 2-way highlight, CI run 1 (local node --test 2026-12-09).
- S5 merged (local): localStorage + hash share/export/import JSON + fallback polish, CI run 1 (local node --test 2026-12-09).
- S6 merged (local): drag/auto-layout/snap/3-example import, CI run 1 (local node --test 2026-12-09).
- S7 merged (local): metrics/goals/why+delta timeline, EDA structural toggle fix, status bar/a11y polish, CI run 1 (local node --test 2026-12-10).
- Added `.github/workflows/ci.yml`, `docs/guardrails/TEST-STRATEGY.md`, `docs/spec/VERIFICATION.md`.
- Docs-steward establish complete: `README.md`, `docs/architecture/README.md`, `docs/adr/README.md`, `.documentation/project.json`.

Next:

1. Record merged slices/CI evidence in STATE + VERIFICATION to satisfy P5/P6.
2. Refine mapping/UX and complete M1 demo.
3. Phase 7+ docs/release when M1 accepted.

Estimates (agent time, p50 to p90):

- M1 remaining (S3+UI+share): 4 to 8 agent-hours wall-clock, plus CI 3 to 8 min per run.
- Main risk: eventline->arch mapping may be too lossy/ambiguous for useful draft without manual fixes.

Cost so far: ~1 context window, 0 CI runs, 2 owner touch-points (plan/brief approval, M0 pivot).

Decisions made without owner:

- New repo/tool; scaffold in `C:\Users\brand\Desktop\Ideas\archline`. Guardrail: approved by owner in chat.
- Reuse strategy: depend on `eventline-axi`, copy small app-shell patterns only (no fork/core merge). Guardrail: owner asked to assert; minimizes drift and keeps eventline non-C4.
- 2-way connectivity = generate/trace/re-import/re-apply (manual action), not realtime sync. Guardrail: owner approved.
- MVP scope: deterministic rule engine + params, no AI/hosted storage/auth/realtime. Guardrail: owner approved.
- Requirement events use `{aggregate}(-fragment)*-{past-tense-verb}` naming. Guardrail: owner instruction + arch guide.
- Must cap set to 5 (from BRIEF, owner-approved). Guardrail: charter default/brief.

Open blocks: none.

- Milestone M1
  - Date: 2026-12-09
  - Slices done: S1, S2, S3, S4
  - Evidence: local `node --test` 11 pass (2026-12-09); local demo served at http://localhost:4173/site/ (2026-12-09)
  - Decisions: `eventline-axi` as dependency; local static UI; manual 2-way trace/sync
  - Demo result: continue (user said next, 2026-12-10)

- Milestone M2
  - Date: 2026-12-10
  - Slices done: S5, S6
  - Evidence: local `node --test` 11 pass (2026-12-10); local UI smoke (serve /site) baseline+apply/replay+import 3 examples+export/import/share+EDA toggle (2026-12-10)
  - Decisions: one canonical store node toggled `database <-> event-store`; reducer resolves store by id/kind; mode-aware import mapping
  - Demo result: continue to M3 (owner approved 2026-12-10)

- Milestone M3
  - Date: 2026-12-10
  - Slices done: S7
  - Evidence: local `node --test` 12 pass (2026-12-10); local UI smoke (metrics/goals/why+delta, EDA toggle structural, share/export/import)
  - Decisions: reducer emits summary/changes; metrics() derived from state; EDA toggle is structural (store node+edges)
  - Demo result: continue to release (owner approved 2026-12-10)

## Approvals

- 2026-12-10: Owner approved release notes: `docs/project/RELEASE-NOTES.md` approved as internal draft (not for publishing). (chat)
- 2026-12-10: Owner approved posts: `docs/posts/2026-12-10-archline-draft.md` approved as internal draft (not for publishing). (chat)

## Operation rehearsal (local)

- 2026-12-10: Rollback rehearsal (local): Reset baseline + reload from localStorage/JSON export. rollback time 30s.
- 2026-12-10: Restore rehearsal (local): Import JSON export restored model. restore time 30s.
- 2026-12-10: Alerts fired once in test (local): invalid JSON/unknown event shows inline UI error. time 10s.
- 2026-12-10: No public go-live. Local MVP only; no vX.Y.Z tag deployed by pipeline.
