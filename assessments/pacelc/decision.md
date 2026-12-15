# Decision: incorporate PACELC into eventline

- Slug: pacelc
- Date: 2026-12-14
- Verdict: go
- Artifacts reviewed: intake.md, research.md, definition.md, shape.md, specs/constitution.md

## Scorecard

| Criterion | Rating | Justification |
|---|---|---|
| Problem validity | adequate | A multi-region model can state a uniqueness reject that a split breaks, and nothing can record or check the partition choice (definition, research: Data and Constraints). |
| Evidence strength | adequate | Repository facts are high confidence and measured; the literature is cited from recall at medium confidence; demand is only the owner's. |
| Value versus cost of inaction | adequate | Completes the consistency story #86 and #88 started and catches a real mistake class, but no outside user is waiting on it. |
| Feasibility and appetite fit | adequate | Option B reuses existing annotation parsing, guard helpers, `@accept` and the deployment region count; it does not fit today's 797 bytes of bundle headroom without #124. |
| Strategic fit with the constitution | strong | Pure library, draws only what is stated (principle II), one rule in the catalogue (V), unannotated models unchanged. |
| Risk posture | adequate | Key risks are named and mitigated: name collision with `@partition` (owner picks the name), boundary-less commands (command-level statement), bundle budget (sequence after #124, fall back to docs only). |

## Verdict and Rationale

Go on option B: a stated split behavior on the write scope, one core warn rule, a listing column, a deployment caption, and a PACELC docs mapping.
Problem validity and evidence are both adequate and shape.md recommends an option, so the go rules hold.
The derived classification (option C) is rejected because nothing states the partition letter and the "else" letter is per read, so any label would be a guess, which the constitution forbids drawing.
Docs only (option A) is the fallback if #124 frees too little headroom.
One of the issue's proposed checks, consistency-first across async-replicated regions, is dropped because it describes a coherent design (PNUTS, PC/EL), not a contradiction.
No criterion is rated unknown; the weakest evidence is demand, which comes only from the owner.

## Go Handoff

- Problem statement: a multi-region model cannot say what a write does when regions lose contact, so it can state a uniqueness rule its deployment cannot keep, and nothing reports it.
- Chosen option: B. A statement, placeholder `@split(refuse|accept)`, on a boundary, or on a command that has no boundary.
  No statement means no change.
  One core warn rule flags a command that rejects from history it reads while its scope accepts writes during a split across two or more regions; `@accept` with a reason acknowledges it.
  The `boundaries` listing and `parse -f json` show the statement; the deployment shard caption adds "refuses writes when cut off" or "accepts writes when cut off".
  The docs gain a language section, the regenerated rule page, and a PACELC mapping placed in the consistency guide after #90 lands; the glossary and system context pages say `@replication` is not checked.
- In scope: parsing the statement, one rule, two labels, docs mapping, examples for the username and swipe models.
- Out of scope: region of a read, replication topology and lag, failover, any derived or system-wide label, interpreting `@replication`, a check for non-reject branches, editing docs/CONSISTENCY.md while #90 is open.
- Success metrics: unannotated models byte-identical in every output; the username model gives exactly one finding with accept and none with refuse; bundle at or under 60,000 bytes gzip; edit loop under 50 ms at 30 kB.
- Carried-forward open questions:
  - [NEEDS CLARIFICATION: the annotation name; recommended `@split(refuse|accept)`]
  - [NEEDS CLARIFICATION: where it attaches; recommended boundary plus command for boundary-less commands]
  - [NEEDS CLARIFICATION: whether `@replication` stays uninterpreted; recommended yes, with the docs saying so]
  - [NEEDS CLARIFICATION: sequencing; recommended build after #124 lands, docs only first if headroom stays short]

## Owner Decisions

Recorded 2026-12-14 at verdict review: the go verdict is accepted, and the four carried-forward questions are answered as recommended.

- Name: `@split(refuse|accept)`.
- Attachment: on a boundary, and on a command that has no boundary.
- `@replication`: stays uninterpreted, and the docs say so.
- Sequencing: build after #124 lands; ship the docs mapping alone first if bundle headroom stays short.

The run ends here without continuing into specification; the build is a separate ticket.
