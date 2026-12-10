# Brief: archline

Problem: Brandon (and system-design users) must redraw event models and architecture diagrams separately for each system. Eventline aligns requirements as event models, but there is no fast path from that model to an architecture view, and arch changes do not trace back to requirement events.

Target user: Builder using eventline to model a system who needs a quick, defensible architecture diagram that stays connected to the event model.

Success (measurable): By MVP demo, a user can (1) open archline to a single-server baseline, (2) apply at least 5 deterministic requirement events and see the arch diagram change, (3) import an eventline model and generate/trace an arch draft, and (4) share/reload the model by link/export without hosted storage.

Kill: If after MVP build the eventline->arch mapping cannot produce a useful draft for 3 real eventline examples (twitter, rate-limiter, payment-webhook) without manual re-modeling of every node, stop or narrow scope.

Constraints:

- New repo/tool (`archline`), separate from eventline; prefer dependency on `eventline-axi` over fork/copy.
- Web/browser first (same as eventline). No hosted storage, no auth, no AI in MVP.
- Deterministic rule engine with params; no provider keys. AI seam only.
- C4-ish but not C4-tethered; quick interview feel; DSL first-class.
- Event names: `{aggregate}(-fragment)*-{past-tense-verb}`.
- Share/collab via link/export/import only for MVP. Snap on/off supported.

Out of scope (launch): realtime multi-user sync, hosted persistence, auth/accounts, AI suggestions/providers, desktop/CLI/lib/axi/reactive-skill packaging beyond seam, full C4 compliance, automatic live sync without user action.

Must cap: 5
