# Feature Specification: Recover the parse time the name resolver added

**Feature Directory**: `specs/059-resolver-parse-time`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Issue #208 (https://github.com/bytesbybrandon/eventline/issues/208): scoping names to their context (#51) added a name resolver to every parse. Parsing a 50-copy model is about 20% slower (about +1.2 ms; about +0.3 ms at the 30 kB P0 size), which the owner accepted as an exception to the 5% rule. Investigate one hidden record per reference instead of three properties, no `matches` array for a reference that resolves to one element, building the index lazily or reusing it, and whether parse can return within 5% of 1.25.0 without changing JSON output (FR-004 of specs/056-context-names). Measure with a parse-only microbench (many alternating runs) as well as scripts/bench.js."

### Measured so far

The 50x bench model is `node scripts/bench.js --write` (132,367 bytes).
The pre-#51 baseline is main at `2907b10`, the commit before #207 merged; it includes the flows (#34) added after 1.25.0, so it measures #51 alone.
The machine slowed during the session (a 50x parse went from about 5.5 ms to about 13 ms), so each table below compares arms measured in the same window only.

Where the cost is:

- The resolver (`lib/scopes.js`) and the repeat checks (`repeats()` in `lib/parser.js`) are the whole gap: main with both stubbed out parses as fast as the baseline.
- One parse allocates about 11.9 MB on the baseline and 12.8 MB on main; the resolver accounts for about 820 kB and `repeats()` for about 245 kB.
- Stubbing parts of the resolver one at a time puts the time in building the name index, not in the hidden writes on references; dummy allocations of the same size cost nothing measurable.
- After warm-up there are no deoptimizations; the branch prototype has the same number of scavenges as the baseline, each slower (about 1.3 ms against 0.8 ms per parse), plus more full collections.

A prototype (kept outside the branch) cuts the allocation without changing output, and all 1,092 tests pass on it:

- the index holds the one entry of a name defined in one scope, with no `Map` or array per name;
- element lists are created at their final size;
- one property descriptor is reused for every hidden write;
- a resolved reference gets no `[target]` array, and `lost` is set only when a context is missing;
- `repeats()` reads the index and a list of repeats recorded while it was built.

It allocates about 12.0 MB per parse: 740 kB less than main, 170 kB more than the baseline.
What that buys depends on the measurement:

| Measurement | main vs baseline | prototype vs baseline |
|---|---|---|
| Separate processes, one lib each, alternating, 30 rounds, median ratio [quartiles] | +10.3% [+6.5, +12.2] | +11.2% [+8.5, +12.5] |
| One process, all libs interleaved call by call, 8 processes, median ratio [quartiles] | +7.1% [+6.5, +8.2] | +2.3% [+1.7, +2.8] |
| `node scripts/bench.js`, 5 alternating runs, median 50x parse cell | +26.1% | +9.3% |

The separate-process microbench is the one the issue asks for, and on it the prototype is no faster than main.
The interleaved run and `bench.js` show a gain, but the interleaved run also halves main's own gap, so it hides part of this cost.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Parsing is as fast as before names were scoped (Priority: P1)

A modeler edits a large model in the playground, or an agent runs `eventline-axi parse` in a loop.
Every keystroke and every call parses the model, so the parse cost #51 added is paid on every edit.
After this change, parsing allocates less and is no slower than on main.

**Why this priority**: parse sits under every command and every playground update, and it is the P0 cell #207 left over budget.

**Independent Test**: Run the parse-only microbench (FR-006) on the baseline, main and the branch, and `node scripts/bench.js` on all three.

**Acceptance Scenarios**:

1. **Given** the 50x bench model, **When** the parse-only microbench alternates the baseline and the branch, **Then** the branch meets SC-001.
2. **Given** the same model, **When** one parse runs, **Then** the branch allocates less than main does.
3. **Given** `node scripts/bench.js` run on the baseline, main and the branch, **When** the tables are compared, **Then** no cell of the branch is slower than main beyond run-to-run noise, and the edit loop at 10x stays under 50 ms.

---

### User Story 2 - Nothing a user sees changes (Priority: P1)

A modeler or agent who parses, checks or draws any model gets exactly what main gives today.

**Why this priority**: this is a speed change only; #51's behaviour was approved as it is.

**Independent Test**: The full test suite, including the guarantee goldens and the JSON-unchanged tests of `test/context-names.test.js`, passes with no golden regenerated.

**Acceptance Scenarios**:

1. **Given** every model in the repository, **When** it is parsed, **Then** `parse -f json` output is byte-identical to main's.
2. **Given** a model with a read model, boundary or named policy defined twice in one scope, or a named policy that clashes with a command, read model or event, **When** it is parsed, **Then** the parse error, its line and its `first` line are the same as on main, for a single file and for a folder.
3. **Given** ambiguous, unknown-context and undeclared references, **When** the model is checked or drawn, **Then** the findings, board ids and labels are the same as on main.

### Edge Cases

- A name defined in one scope, in two scopes, and in one scope twice (the repeat error).
- A command known only as the one a policy rule runs, in one or several scopes.
- A reference written `Context.Name`, to a known and to an unknown context.
- A flow step naming a command, read model or named policy, unique or ambiguous.
- `@awaits` names, resolved and ambiguous.
- A model read through the kernel's read-only view and through the board's spread copy of a policy.

## Clarifications

### Session 2026-12-21

- Q: Parse alone does not get back within 5% of the baseline with the resolver changes. Which route may the build take: a lazy index, tuning unrelated parser hot spots, shipping the allocation cuts and keeping the exception, or no code change? → A: Ship the allocation cuts and keep the #207 exception with updated figures.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The build MUST ship the allocation cuts of the prototype and keep the #207 parse exception, with its figures updated to this measurement (Clarification Q1). Parse MUST be no slower than main on the separate-process microbench; reaching 5% of the baseline is not required.
- **FR-002**: One parse of the 50x model MUST allocate clearly less than on main (SC-002).
- **FR-003**: Output MUST NOT change: `parse -f json`, every finding, every parse error with its line and `first` line (single file and folder), and every board id and label stay as on main.
- **FR-004**: The resolution a reference carries MUST keep its meaning for every in-repo reader: `target` is unchanged.
  `matches` lists elements only when the reference is ambiguous, as the data model of spec 056 states, and is an empty shared array for a resolved or unknown reference (on main a resolved reference carries `[target]`).
  `lost` is present only on a reference that names a missing context (on main it is `null` elsewhere).
  Both are visible through the kernel's read-only view, so the PR names them as changed internal contracts.
- **FR-005**: The work MUST ship with the evidence the issue asks for, in the PR:
  - a parse-only microbench of the 50x and 10x models that alternates the baseline, main and the branch in separate processes, with the median ratio and its quartiles;
  - `node scripts/bench.js` before and after, on the baseline lib, main and the branch, alternating;
  - the bytes one parse allocates on each.
- **FR-006**: The P0 budget blocks of the changed functions (`find`, `resolve`, `repeats`) MUST stay current.
- **FR-007**: The record of the #207 exception MUST keep the exception open and give the new figures, and say that the eager resolver cannot reach 5% alone.

### Key Entities

- **Index entry** (`lib/scopes.js`): `{ kind, name, context, els, box }`, one per scope that defines a name; unchanged in shape.
- **Reference resolution** (non-enumerable, on the reference): `target`, `matches`, `lost` as FR-004 states.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the 50x bench model, the separate-process parse-only microbench puts the branch's median per-round ratio to main at or under +2%, the round-to-round noise of that bench (at least 20 rounds, quartiles reported), and the interleaved microbench and `scripts/bench.js` put it below main.
- **SC-002**: One parse of the 50x model allocates at least 500 kB less than on main (main allocates about 900 kB more than the baseline).
- **SC-003**: Every model in the repository keeps byte-identical `parse -f json` output, and no guarantee golden is regenerated.
- **SC-004**: All existing tests pass unchanged, and `site/eventline.js` stays at or under 62,500 bytes gzip and `site/diagrams.js` at or under 8,500 (the prototype adds 243 bytes to `site/eventline.js`: 62,330).

## Assumptions

- The pre-#51 baseline is `2907b10`: the issue's "1.25.0" means the parse cost before #51, and `2907b10` is the last main before #51, with the flows of #34 that 1.25.0 lacks.
- Reusing the index across parses of the same text is out of scope: the playground parses changed text, so a cache keyed by text never hits in the edit loop.
- The parse-only microbench is a scratch tool for the PR evidence, not a new script in the repository.
- Parser hot spots unrelated to the resolver (`balanced`, `squash`, `splitTop`) and a lazy index stay out of scope (Clarification Q1).
