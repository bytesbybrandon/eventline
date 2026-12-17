# Research: worker-declarations

## R1: Where the statement is recognized

- Decision: a `FORMS` entry `{ match: (w, rest) => w === 'worker' && /^[ \t]+(?!from\s*\[)[A-Za-z_]/.test(rest), parse: (sc, model) => parseWorker(sc, model) }` right after `service`.
- Rationale: `FORMS` is tried in order, and every 1.21.0 meaning of `worker` (followed by `->`, `{`, `@`, `--[`, `from [` or a line break) fails this match, so it falls through to the policy forms as today (spec "Reproduction on main").
  `[ \t]+` keeps a line break out, as the `event` declaration form does.
- Alternatives considered: `NAMED` (`\s*[A-Za-z_]`), as `actor` uses. Rejected: it crosses a line break, so `worker` alone on a line would swallow the next line's first word (spec FR-001).

## R2: Reading the declaration

- Decision: `parseWorker` reads the name with `sc.ident`, the block with `splitTop(sc.balanced())` split as `parseActor` does, then `parseAnnotations(sc)`; it pushes `{ name, attributes, notes: notesFrom(annotations), line }` plus `annotations` when non-empty.
  Field order in the object is `name, attributes, annotations, notes, line`, so JSON reads in the order the spec lists.
- Rationale: it reuses the parser's own block split, annotation reader and `notesFrom`, so `@note` works as on commands and `@accept` reaches `annotations.accept`.
- Alternatives considered: a shared helper with `parseActor` and `parseService`. Rejected because #154 rewrites those two (plan "Structure Decision").

## R3: Duplicates and context

- Decision: `sc.workers = new Map()` (name to declaration), checked before push; the error names the first line.
  `parseStatement` adds `workers` to its `before` counts, so a worker inside a context gets `context`.
- Rationale: the same shape as `sc.declared` for events and the existing context loop; both are O(1) per statement.

## R4: The three rules

- Decision:
  - `workerIssues(model)` in `lib/rules/core.js`, added to `check` after `serviceIssues`, builds one lower-case `Map` of actor and service names to their kind and line, and one `Set` of worker names that any policy rule runs.
    For each worker it reports `worker-kind-conflict` once per matching actor or service declaration, and `worker-unused` when the set lacks its name.
  - `workerUndeclared(model)` in `lib/rules/profile.js`, added to `eventmodelingIssues`, returns nothing when `model.workers` is empty; otherwise it reports each policy and worker name that is neither a declared worker (exact) nor a declared service (lower case), once, at the first rule's line, naming the policy with the `policyWho` shape.
- Rationale: one pass over actors, services, workers and policy rules each, so O(a + s + w + p·r).
  `policyWho` is local to `core.js`; `profile.js` already names policies through `Model.policyName` and `Model.policyLabel`, so the message is built from those with the same result (`NotifyOnPayment`, `on "invoice-paid"`, or the `from [...]` label).
- Alternatives considered: `worker-undeclared` in `core.js` behind a profile flag. Rejected: eventmodeling rules live in `profile.js`.

## R5: Findings and @accept

- Decision: `statements()` adds `add('worker', w.name, w)` for each worker; `accepted()` reads marks from `model.workers` too; `acceptIssues` iterates `[...carriers(model), ...model.workers.filter((w) => w.annotations)]`.
- Rationale: spec FR-009; `carriers()` also feeds `@hotspot`, which stays out for workers.
  A worker has no `endLine`, so `statements()` uses its `line`, as it does for actors.

## R6: The actors table

- Decision: rows `{ name, attributes, notes }`, with attributes as `key: value` joined by `, ` (a bare attribute as `key: true`, the parser keeps `true`) and notes joined by `; `.
  TOON and text print `formatOutput('workers', ...)` after the actors table, separated by a blank line as `parse` joins tables; `-f json` prints `fmt.json({ actors: rows, workers })`.
  With no worker declared the code path is today's single `formatOutput` call.
- Rationale: spec Clarifications Q1.

## R7: The board box

- Decision: `placeUnusedWorkers(model, g)` in `layoutBoard`, after `placeRepeats`, for each declared worker that no policy rule runs (named or not, the same test as `worker-unused`), in written order: `g.put('pol:' + name, 'actor', name, g.next('actor', g.end - 1), { kind: 'policy', sub: 'worker', slice: 'automation', planned: false, fullNotes: w.notes, notes: [], ranges: [[w.line, w.line]] })`, then `g.bump`.
  `unusedReadModelIds` becomes `unusedIds` and also returns those box ids, so `pruneBoard`'s early return holds only when neither kind is unused.
- Rationale: spec FR-012; `g.end` is the first column past everything placed, so the boxes sit after the last column; `kind: 'policy'` gives the processor look, and `fullNotes` is the tooltip svg.js draws.
  The board and `worker-unused` use the same test for "run", so they always agree.
  The box carries `slice: 'automation'` like every processor box (no renderer reads it) and appears in no slice; it matches an ordinary processor box except for `sub`, `ranges`, `fullNotes` and having no edges.
- Alternatives considered: placing the boxes in `placePolicies`. Rejected: later inserts could put other boxes after them.

## R8: Version and goldens

- Decision: no version bump; the release note goes in the PR body.
  The two "Unexpected" goldens in `test/fixtures/guarantee/parse-errors.json` are regenerated with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` because the message now lists `worker`; every other golden must stay byte for byte.
