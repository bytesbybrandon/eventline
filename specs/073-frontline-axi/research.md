# Research: frontline-axi

**Date**: 2026-12-25

Each decision names what was checked and what was rejected.

## R1: Build `bin/` as archline-axi's is

- Decision: three files (`frontline-axi.mjs`, `cli.mjs`, `output.mjs`), with `commandOf`, `invocation`, the `Exit` class and `main` taken from `products/archline/bin/cli.mjs` and cut down to frontline's commands.
- Rationale: the owner asked for the conversion "the same way archline-axi was done"; archline-axi's shape already passes the rubric, its CC and CRAP limits and its CI timing step.
- Rejected: a shared CLI helper package, which would be a new package and a release ahead of this one.

## R2: The TOON encoder is a copy (C5)

- Decision: `bin/output.mjs` is a byte copy of archline-axi's, header included, with its tests copied as `test/output.test.js`, which also reads both files and checks their bytes are equal; the C5 pointer is in that test's header, not in the copy.
- Checked: eventline-axi 1.29.0 does not export `lib/output.js`; archline-axi is not a dependency of frontline and should not become one.
- Rejected: moving the encoder into `@productline/kernel` now, which needs a kernel release before frontline-axi can publish; it is the follow-up.

## R3: Read the model file directly

- Decision: `fs.readFileSync(model, 'utf8')`, as `bin/frontline.mjs` does.
- Checked: `eventline-axi/node`'s `load` also reads folders, which contract 068 section 4 rules out, and frontline needs no sidecar yet.
- Rejected: `load(target)` with a folder refusal on top, which adds a dependency path for nothing.

## R4: `otherGaps` as data, pinned before it changes (FR-005, SC-004)

- Decision: `otherGaps(model, screens)` returns `{ id, message, line }` and both callers format the sentence; the engine goldens are recorded from the unchanged engine first.
- Checked: `src/report.js`'s `otherGaps` is called by `reportText` and by `wireframeHtml` (`src/html.js` line 107), each passing its own `at`; today no test pins `html` bytes, and only billing and billing-front have report goldens.
- Rejected: parsing the line back out of the sentence in `bin/`, which ties the CLI to the wording; and adding the field without goldens, which leaves byte identity unproven.

## R5: One error rule for `counts.errors` and `check`'s exit (C3)

- Decision: `severity === 'error' && !finding.accepted`, the test of `products/eventline/lib/commands/validate.js` line 57.
- Checked: `check()` sets `accepted` on a finding an `@accept` covers (`lib/rules/index.js` line 160); the kernel's `canAccept` is `tier !== 'invariant'`, so a core error rule can be accepted and a `front` parse error cannot.
- Probed: `@front.message(nope)` on `billing-front.dsl` gives `severity: error, rule: parse, namespace: front` at line 21.

## R6: The `-o` guard compares resolved paths

- Decision: `path.resolve(out) === path.resolve(model)`, before any read, as archline-axi's `guardOut`.
- Rejected: `fs.realpathSync`, which would catch symlinks but must read the file system and can fail before the model's own read error; case folding, which is wrong on case-sensitive file systems.
- Any other existing file is overwritten, as `bin/frontline.mjs` and archline-axi's `export -o` do.

## R7: The publish smoke runs `check` on a real model

- Decision: the smoke copies `products/frontline/test/fixtures/billing.dsl` from the checkout into its temp folder and runs `npx --no-install frontline-axi check billing.dsl`.
- Rationale: `--version` loads no eventline code, and `rules` loads it, since `cli.mjs` imports `eventline-axi` at its top, but parses nothing; only a model command proves the installed pin parses and checks a model.
- How: after `cd "$dir"`, copy `"$GITHUB_WORKSPACE/products/frontline/test/fixtures/billing.dsl"` there; a local rerun needs a temp folder with no `node_modules` above it.
- Rejected: a model written inline in the workflow, which can drift from the language; billing is the contract's first-slice model.

## R8: TOON validity without a TOON dependency (SC-007)

- Decision: in the repository, a structural checker in the pattern of `products/eventline/test/toon-output.test.js` over every command's output on the five fixtures; outside it, `@toon-format/toon` 4.4.0 in strict mode in scratch, with the run in the PR.
- Probed: mock home, `screens` and `check` outputs for `billing.dsl` and `twitter-ui.dsl`, built with archline-axi's encoder, all decode in strict mode, including the quoted `@trigger(...)` lines and eventline messages with quotes.

## R9: Accepted findings read as eventline-axi validate shows them

- Decision: severity `accepted` and ` (accepted: <reason>)` on the message, in `check`'s TOON, JSON and text, and the same marker in the report and HTML lines (FR-005).
- Checked: `products/eventline/lib/commands/validate.js` line 61 shows rows that way; its JSON keeps `check()`'s objects as they are, where frontline-axi's JSON carries the marker too, so all three formats agree.

## R10: Version and private (C4, C6)

- Decision: `0.1.0` and no `private`, as archline-axi went to `0.1.0` at its rename and dropped `private` in PR 315.
- Checked: `npm view frontline-axi` is a 404; `npm view frontline` is someone else's package at 0.0.11.
