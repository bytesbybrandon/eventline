# Feature Specification: State what a write does when regions lose contact

**Feature Directory**: `specs/029-split-choice`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #126 (https://github.com/bytesbybrandon/eventline/issues/126): incorporate PACELC, modeling the partition choice beside the latency and consistency choice. The idea assessment on branch `assess/pacelc-126` returned go on option B, and the owner decided (issue comment): `@split(refuse|accept)` on a boundary, or on a command that has no boundary; a model without it is unchanged, byte for byte; one core warn for a write scope that accepts during a split, runs in two or more regions, and rejects based on history it reads, naming the fixes `@split(refuse)`, `@cost(regions=1)` or `@accept` with a reason; the statement shown in a `split` column of the `boundaries` listing, in `parse -f json`, and in the deployment shard caption, such as \"refuses writes when cut off\"; nothing derived (no PA/EL label); docs with a PACELC mapping (else side: read stances plus `@update`; partition side: `@split`); `@replication` stays uninterpreted and the docs say so."

## Today's behavior

Measured on 2026-12-16 in this copy, on a two-region scratch model with `boundary Username(username) @split(accept)` and a boundary-less `swipeRight` with `@split(refuse)`.

1. `@split(...)` already parses as a free annotation: `parse -f json` shows `"annotations": {"split": {"_": ["accept"]}}` on the boundary and on the command, and nothing checks it.
2. The `boundaries` listing prints `split` in its `annotations` column.
3. The deployment diagram draws one shard box per boundary, captioned like `by username · 100 shards · in 2 regions` or `this region only`.
   A command with no boundary has no box of its own in the deployment diagram.
4. `@cost(regions=n)` is read only on boundaries, by the deployment diagram (`regionCountOf` in `lib/diagram/system.js`).
5. `examples/username.dsl` and `examples/swipe-right.dsl` declare no system block and no regions.
6. `site/eventline.js` is 49,248 bytes gzip (`zlib.gzipSync` of the whole file) against the 60,000-byte budget.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - State the partition choice of a write scope (Priority: P1)

A modeler of a multi-region system writes `@split(refuse)` or `@split(accept)` on a boundary, or on a command that scopes by tag query and has no boundary, to record whether writes in that scope are refused or accepted while regions cannot reach each other.

**Why this priority**: the partition half of PACELC cannot be recorded today, and the check and every display depend on the statement.

**Independent Test**: Parse models with and without the statement and compare `parse -f json` and every other output.

**Acceptance Scenarios**:

1. **Given** `boundary Username(username) @split(refuse)`, **When** `parse -f json` runs, **Then** the boundary carries `"split": "refuse"` and its `annotations` no longer carry `split` (FR-002).
2. **Given** a command with no boundary that writes `@split(accept)`, **When** `parse -f json` runs, **Then** the command carries `"split": "accept"` (FR-002).
3. **Given** any model that does not write `@split`, **When** any command or diagram runs, **Then** the output is byte for byte what main produces (FR-008).
4. **Given** a bare `@split`, `@split<accept>`, `@split()`, `@split(maybe)`, `@split(mode=accept)`, `@split(refuse, accept)`, or `@split` written twice on one statement, **When** the model parses, **Then** the parse error is exactly the FR-003 message; FR-003 holds the full list of bad forms (FR-003).
5. **Given** a command that has a boundary and also writes `@split(...)`, **When** the model parses, **Then** the parse error is exactly the FR-004 message (FR-004).

---

### User Story 2 - Be warned when a split lets two regions pass the same check (Priority: P1)

A modeler states that a write scope accepts writes during a split, the scope runs in two or more regions, and one of its commands rejects based on history it reads, such as `reject TAKEN` on a username claim.
`validate` warns that each region can pass that check on its own, so the invariant can break during a split, and names the fixes.

**Why this priority**: this is the mistake the issue exists to catch.

**Independent Test**: Validate the two-region username model with `@split(accept)` and with `@split(refuse)`.

**Acceptance Scenarios**:

1. **Given** the two-region username model with `boundary Username(username) @split(accept)`, **When** `validate` runs, **Then** exactly one finding of the new rule is reported, on `claimUsername` (SC-002).
2. **Given** the same model with `@split(refuse)`, **When** `validate` runs, **Then** the new rule reports nothing (SC-002).
3. **Given** the accept model with `@cost(regions=1)` on the boundary, **When** `validate` runs, **Then** the new rule reports nothing (FR-005).
4. **Given** the accept model in a system that declares one region or none, **When** `validate` runs, **Then** the new rule reports nothing (FR-005).
5. **Given** the accept model with `@accept(rule="<new rule>", reason="...")` on `claimUsername`, **When** `validate` runs, **Then** the finding is marked accepted with that reason, as every accepted finding is today (FR-006).
6. **Given** a boundary-less command with `@split(accept)` in a two-region system that rejects on a count of a fact it reads, **When** `validate` runs, **Then** the new rule reports once on that command (FR-005).

---

### User Story 3 - See the stated choice where readers look (Priority: P2)

A reviewer reads the `boundaries` listing or the deployment diagram and sees what each boundary does during a split, exactly as stated, with no derived PACELC label.

**Why this priority**: the statement is only useful if readers can see it, but the check (US2) carries the main value.

**Independent Test**: Run the `boundaries` listing and draw the deployment diagram for the two-region username model with each value, and with no statement.

**Acceptance Scenarios**:

1. **Given** at least one boundary states `@split`, **When** `eventline-axi boundaries` runs, **Then** a `split` column shows each boundary's stated value, empty where none is stated (FR-007).
2. **Given** no boundary states `@split`, **When** `eventline-axi boundaries` runs, **Then** the listing is byte for byte today's, with no `split` column, as a new test of the listing asserts (FR-007, FR-008).
3. **Given** `boundary Username(username) @split(refuse)` in two regions, **When** the deployment diagram draws, **Then** the shard caption reads `by username · in 2 regions · refuses writes when cut off`; with `@cost(shardFanout=100)` it reads `by username · 100 shards · in 2 regions · refuses writes when cut off`; a one-region boundary reads `by username · this region only · refuses writes when cut off` (FR-007).
4. **Given** a command-level `@split`, **When** the listings run, **Then** the `commands` listing shows a `split` column with that value, present only when some command states `@split` (FR-007).

---

### User Story 4 - Read eventline in PACELC terms (Priority: P2)

A modeler who knows PACELC reads the consistency guide and can place every existing annotation on it: the else side is the read stances (`@strong`, `@eventual`, `@fresh<d>`) plus `@update(inline|async)`, and the partition side is `@split`.
The language reference documents `@split` and the glossary and system context pages say `@replication` is not checked.

**Why this priority**: docs carry the vocabulary; they can ship alone if the bundle fell short, which it does not.

**Independent Test**: Read `docs/CONSISTENCY.md`, `docs/LANGUAGE.md`, `docs/RULES.md`, `EVENTLINE-AXI.md`, `docs/GLOSSARY.md`, `docs/SYSTEM-CONTEXT.md` and `docs/INTERVIEW_SIMULATION.md`, and run `node --test test/consistency-guide.test.js`.

**Acceptance Scenarios**:

1. **Given** the consistency guide, **When** a reader looks for PACELC, **Then** one section maps the else side and the partition side to the annotations above, shows the `split-guard` finding as `console` output of `validate` on a scratch file, and shows the fixed model, which checks clean (FR-009).
2. **Given** any doc that shows `@replication(...)`, **When** a reader reads it, **Then** the page says nothing parses or checks `@replication` beyond keeping it as a free annotation (FR-010).
3. **Given** the docs, **When** they quote or paraphrase a paper or name a product's PACELC class, **Then** the claim is checked against the source and cited in the FR-011 form, or left out (FR-011).

---

### Edge Cases

- `@split` written twice on one boundary or command: a parse error, as `@update` and `@append` do today; FR-003 holds the full list of bad forms.
- `@split` with a key, such as `@split(mode=accept)`, or any value other than exactly `refuse` or `accept`: a parse error naming the form; see FR-003 for the full list.
- `@split` on a read model, event, policy or system block: stays a free annotation, as today, and nothing reads it.
- A boundary that states `@split` but that no command uses: shown in the listing and caption; the rule has nothing to check.
- Several commands in one accept boundary that each reject from history: one finding per command, naming its first such guard.
- A reject branch whose guard names nothing the command reads, such as a check on a parameter: no finding.
- A command that already accepts `guard-outside-append` for the same guard: the new rule still reports, because it has a different cause (two regions, not two concurrent requests in one region); one more `@accept` covers it.
- A model that wrote `@split(...)` before this change, when it was a free annotation:
  - `@split(refuse)` or `@split(accept)` on a boundary or a boundary-less command moves out of `annotations` into `split` in `parse -f json`, and out of the `annotations` column into the `split` column of the listing;
  - any other form, and any `@split` on a command that has a boundary, now fails to parse with the FR-003 or FR-004 message; this is a deliberate break, noted in the release note;
  - `@split` on a read model, event, policy or system block is unchanged.

## Clarifications

### Session 2026-12-16

Settled by the owner on issue #126, recorded here so the spec does not reopen them:

- Name `@split(refuse|accept)`; placement on a boundary, or on a command with no boundary; absent means byte for byte unchanged.
- One core warn, with the fixes `@split(refuse)`, `@cost(regions=1)` or `@accept` with a reason.
- Shown in the `boundaries` listing, `parse -f json` and the deployment shard caption; nothing derived.
- Docs: PACELC mapping; `@replication` stays uninterpreted and the docs say so.
- Consistency-first across async-replicated regions is a valid design, not a finding.

Answered by the owner at clarify:

- Q: What is the rule id and its fix text? -> A: `split-guard`, with the fix "State @split(refuse), keep the scope in one region with @cost(regions=1), or accept the finding with a reason."

Answered by the owner at spec review:

- Q: The fix text names "on the boundary", which does not fit a boundary-less command; what is it? -> A: Scope-neutral: "State @split(refuse), keep the scope in one region with @cost(regions=1), or accept the finding with a reason."
- Q: What counts as rejecting on history the command reads? -> A: A reject branch whose guard names any `on [...]` event or alias, or any `from [...]` read model or alias; one finding per command, naming the first such guard.
- Q: What does the deployment caption say? -> A: It ends with " · refuses writes when cut off" or " · accepts writes when cut off", shown even on a single-region boundary.
- Q: What if a command that has a boundary states `@split`? -> A: A parse error that points to the boundary.
- Q: Where does a command-level statement show, and how many regions does it run in? -> A: A `split` column in the `commands` listing, present only when some command states `@split`; `@cost(regions=n)` on a boundary-less command is read the same way as on a boundary.
- Q: Where do the demonstrating models live? -> A: Test fixtures and the docs only; the existing examples stay unchanged.

Answered by the owner during the build:

- Q: Which sources does the PACELC section cite? -> A: Both, in the FR-011 form: Abadi, "Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story", Computer 45(2), 37-42, 2012 (https://doi.org/10.1109/MC.2012.33), as the paper that defined PACELC; and Golab, "Proving PACELC", ACM SIGACT News 49(1), 73-81, 2018 (https://doi.org/10.1145/3197406.3197420), for the definition wording and the formal treatment building on Gilbert and Lynch's proof of CAP. Claims stay within Golab's abstract as Crossref gives it; no theorem, bound, product classification or quotation beyond the definition expansion.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST read `@split(refuse)` and `@split(accept)` on a boundary declaration and on a command line, and MUST NOT read it anywhere else.
- **FR-002**: A boundary or command that states `@split` MUST carry `split: "refuse" | "accept"` in the parsed model and in `parse -f json`, and the `split` key MUST be removed from its `annotations`; a statement without `@split` MUST carry no `split` key (absent, not null).
- **FR-003**: Any `@split` on a boundary or command other than exactly `@split(refuse)` or `@split(accept)` written once MUST be a parse error on that line with the message `Write the split choice once as @split(refuse) or @split(accept)`, followed, when it is written more than once, by `; @split is written more than once`, as `takeOnce` does for `@update`. This covers a bare `@split`, the angle form `@split<accept>`, `@split()`, a value other than `refuse` or `accept`, a key-value form such as `@split(mode=accept)`, and more than one value.
- **FR-004**: A command that has a boundary (`in B(...)`) and states `@split` MUST be a parse error on the command line with the message `Command "<name>" writes in boundary <B>; state @split on boundary <B> instead`. This placement error wins over the FR-003 form error, so an invalid `@split` on a command with a boundary reports the FR-004 message, because the statement belongs on the boundary.
- **FR-005**: A new core rule `split-guard` with severity warn MUST report a command, at most once, when all of these hold:
  - its write scope accepts during a split: its boundary states `@split(accept)`, or it has no boundary and states `@split(accept)` itself;
  - its scope runs in two or more regions: for a boundary, `@cost(regions=n)` if stated, else every region the system block declares, capped at that count, as the deployment diagram counts it; for a boundary-less command, `@cost(regions=n)` on the command read the same way, else every declared region;
  - one of its branches rejects (`reject CODE`) and that branch's guard names, as a whole word, a fact the command reads: an event or alias in `on [...]`, or a read model or alias in `from [...]`.
  The message MUST name the command, the first such guard, its reject code and the read fact, and say that two regions can each pass the check during a split.
- **FR-006**: The rule MUST be listed once in `lib/rules/catalogue.js` (profile core, severity warn, category boundary), with the fix text "State @split(refuse), keep the scope in one region with @cost(regions=1), or accept the finding with a reason."; `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js`; `@accept(rule=..., reason=...)` MUST acknowledge it like any other rule.
- **FR-007**: Readers MUST see only the stated value, never a derived label:
  - the `boundaries` listing MUST add a `split` column after `shardKey` only when at least one boundary states `@split`, as the `commands` listing adds `returns` only when some command states it;
  - the deployment shard caption of a boundary that states `@split` MUST end with ` · refuses writes when cut off` or ` · accepts writes when cut off`, placed last, after the shard key, any shard count and the region text, including a boundary captioned `this region only`;
  - a command-level statement MUST appear in `parse -f json` and in a `split` column of the `commands` listing, added after the last column only when at least one command states `@split`, as `returns` is; a command-level statement draws nothing on the deployment diagram, which has no box for a boundary-less command.
- **FR-008**: For any model that does not write `@split`, every output MUST be byte for byte what main produces. This is shown by `npm test` passing with no existing test, fixture or guarantee golden changed or regenerated; by a new test that runs `lib/commands/boundaries.js` on a model without `@split` and asserts the exact text and JSON of today's listing (no test loads that file today); and by `node scripts/build-site.js` changing no built file other than `site/eventline.js`.
- **FR-009**: `docs/CONSISTENCY.md` MUST gain one PACELC section that maps the else side to the read stances and `@update`, the partition side to `@split`, says eventline states the choice per write scope and derives no system-wide label, and works the two-region username example: the `@split(accept)` model appears only as a `console` block of `validate` output on a scratch file, as "The lagging read model trap" shows `lagging-guard`, and every model block on the page, including the fixed `@split(refuse)` model, stays free of errors and warnings under every profile (`test/consistency-guide.test.js`). `docs/LANGUAGE.md` MUST document `@split`, where it attaches, and its parse errors. `EVENTLINE-AXI.md` MUST document the conditional `split` columns of `boundaries` and `commands`, next to the conditional `returns` column.
- **FR-010**: `docs/GLOSSARY.md`, `docs/SYSTEM-CONTEXT.md` and `docs/INTERVIEW_SIMULATION.md` MUST say, where they show `@replication(...)`, that it is a free annotation nothing checks, and point to `@split` for the partition choice.
- **FR-011**: A doc MUST NOT quote or paraphrase a claim attributed to a paper or a product, or name a product's PACELC classification, unless the claim was checked against the source during this build and is cited on the same line as an inline Markdown link whose text gives author, title, venue and year (or, for product docs, the product and page title), pointing to the DOI or the publisher's or vendor's page; unchecked claims are left out.
- **FR-012**: The new rule and the parsing MUST be covered by tests: the two-region username model with accept, refuse, `@cost(regions=1)`, one region, and `@accept`; a boundary-less command with accept; every parse error of FR-003 and FR-004; the conditional `boundaries` and `commands` listing columns; the caption, including a one-region boundary and a boundary with a shard count, where the split text comes last; `@cost(regions=1)` on a boundary-less command; and a `from [...]` read model guard. The models live in test fixtures and the docs; the files under `examples/` and `site/examples/` stay unchanged. Rule tests MUST filter findings by rule id (`split-guard`) rather than assert the whole finding list, because #129 adds a core rule in parallel.
- **FR-013**: The changed P0 functions (the parser's command and boundary paths, the core rule pass, and `shardSub`, which gains a branch and has no budget block today) MUST keep or gain their Performance & Risk Budget blocks, and the PR MUST carry `node scripts/bench.js` before and after.

### Key Entities

- **Split statement**: `@split(refuse)` or `@split(accept)` on a boundary, or on a command with no boundary; what writes in that scope do while regions cannot reach each other.
- **Write scope**: the boundary a command names with `in B(...)`, or, for a command with no boundary, the command itself.
- **Region count of a scope**: how many regions a scope runs in, read from `@cost(regions=n)` and the system block's `region:` list.
- **History guard**: a reject branch's guard that names a fact the command reads.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `npm test` passes with no existing test, fixture or golden edited or regenerated, and no output of a model without `@split` changes.
- **SC-002**: The two-region username model gives exactly one finding of the new rule with `@split(accept)` and none with `@split(refuse)`.
- **SC-003**: `site/eventline.js` stays at or under 60,000 bytes gzip (`test/site.test.js`), and the PR reports its size before and after as `zlib.gzipSync` of the whole file (49,248 bytes on 2026-12-16).
- **SC-004**: `parse`, `check` and one board render stay under 50 ms at 30 kB, shown by `node scripts/bench.js` before and after in the PR.
- **SC-005**: `grep -nE "Abadi|Brewer|Kleppmann|Gilbert|Lynch|PACELC|PA/E|PC/E|Cassandra|Cosmos|Dynamo|Spanner|PNUTS|MongoDB|Riak" docs/*.md EVENTLINE-AXI.md` has each hit read by a reviewer, who decides whether it attributes a claim to a paper or product; no such line may lack an FR-011 citation link on that line; the PR lists the hits and their citations.

## Assumptions

- Sibling lanes #129 (another core rule) and #127 (board geometry speed) may land first; this spec names no rule count and expects ordinary merges in `lib/rules/catalogue.js` and `docs/RULES.md`.
- The rule needs no knowledge of which region serves a read; it reads only stated annotations and the system block.
- Non-reject branches that a split can make two regions miss, such as the swipe match, are out of scope and noted as follow-up.
- Replication topology, leaders, failover, lag bounds, region of a read, and interpreting `@replication` are out of scope.
- The bundle has room: the assessment estimated 600 to 900 bytes gzip against about 10.9 kB of headroom.
