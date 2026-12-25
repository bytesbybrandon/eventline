# Research: frontline engine and CLI, the first end-to-end slice

## R1: How the engine gets eventline

**Decision**: the engine takes `parse` and `check` as arguments and imports the kernel with the default import `import kernel from '@productline/kernel'`, as archline does; a test asserts no file in `src/` imports `eventline-axi` or a `node:` module; `bin/frontline.mjs` loads them with `createRequire(import.meta.url)('eventline-axi/parser')` and `('eventline-axi')`, as `products/archline/bin/archline.mjs` loads `parse`.
**Rationale**: contract 2.1 and 2.2: the engine never imports eventline, so the browser app can inject the bundled parser.
**Alternatives considered**: importing `eventline-axi` in `src/`: couples the engine to the Node entry and breaks the shared-engine rule.

## R2: Reading the front overlay through the kernel path check() uses

**Decision**: the one reader is `check()` itself. The engine calls `check(model, { extensions: [ext] })` once, where `ext = frontExtension(capture)` is defined for that call; the coverage rule's check function stores `view.overlay('front')` in the call's closure, so the engine gets the identical overlay `check()` built, with no module-level state.
`FRONT`, exported for `validate` and other hosts, is `frontExtension()` with no capture.
**Rationale**: eventline groups elements (contexts, repeated declarations) inside `check()`; reusing its overlay avoids a second implementation of that grouping (FR-003a). A test compares the captured overlay with what `view.overlay('front')` gives on the four fixtures and on a fixture with a command declared twice and a `@front` annotation on a read model.
A spike on the pinned 1.29.0 confirmed that with `FRONT` loaded a rule receives `{"command:openInvoice":{"message":...}}` from `billing-front.dsl` and the `unchecked-namespace` finding is gone.
**Alternatives considered**: frontline's own `createRegistry`, `ids.createIndex` and `buildOverlay` over `namespaced`: reimplements eventline's element grouping and can disagree with it; reading `namespaced[].raw` with a regex: a second parser.

## R3: The annotation syntax

**Decision**: `message` accepts `CODE="text"` pairs separated by commas, matched by one regular expression over the whole raw value (`CODE` is `[A-Z][A-Z0-9_]*`, the text a double-quoted string with `\"` escapes); `empty` accepts one double-quoted string.
Anything else calls `ctx.report` with the expected form and returns `undefined`, so the kernel records a `front` parse finding and no fact; neither parser throws.
**Rationale**: eventline passes the raw text between the parentheses unchanged (`billing.parse.json`: `"raw":"AMOUNT_INVALID=\"Enter an amount above zero\""`), and refusal codes are capital words in the language.
**Alternatives considered**: one annotation per code: `buildOverlay` reports a second `message` on the same element as `fact-twice`.

## R4: Where the coverage checks run

**Decision**: `coverage(model, overlay, { file, text })` in `src/coverage.js` returns the five items as data.
The first `FRONT` rule's check function calls it without text and reports the findings of all five rule ids (the kernel allows one check to report several rules of its namespace); the other four rules have an empty check, and every rule has its title, why and fix.
The engine calls `coverage` again with the text for the report and the wireframe, and prints `check()`'s findings except those five rule ids, so every kernel and malformed-annotation finding prints once.
**Rationale**: the report prints contract 1.5's sentences, which join several elements in one sentence ("cannot tell for InvoiceStatus and OverdueInvoices, since neither has..."); kernel findings are one message each.
Contract 1.5 cites the timer policy's `from` clause at `:34`, a line `parse` does not record (`policies[].from` has no line), so the report finds it in the model text within the policy's lines, skipping comment lines, marked as a `shortcut:` in the code and pinned by a test.
The rule finding, which has no text, cites the read model's line and says "also read by a timer policy (billing.dsl:33-35)".
A line for a policy's `from` in eventline's parse result would remove the search; that is an eventline change and goes to the owner (plan, Owner items).
**Alternatives considered**: formatting the report from rule findings: would need the sentence parts smuggled through messages.

## R5: Determinism and self-containment of the HTML

**Decision**: the page is one string built from the model in model order; the style is inline in one `<style>` element, there is no script, and every citation is `<a href="#L<n>">` into a `<pre>` of the numbered source; text is escaped for `&`, `<`, `>` and `"`.
**Rationale**: FR-007 and FR-008; line links work in a local file with no script.
**Alternatives considered**: a script that highlights the line on click: unnecessary, `:target` CSS does it.

## R6: Coverage of the CLI and the tier limits

**Decision**: `measure.paths` is `["src", "bin"]`, both tiered P1 (CC 12, CRAP 15); `npm run measure` is `node ../../scripts/measure.js . --max-cc 12 --max-crap tier`; CLI tests spawn the CLI, and `measure.js` collects their coverage because it sets `NODE_V8_COVERAGE` for the whole `npm test`, child processes included.
**Rationale**: the team lead's gate: new code under its tier limits, no allow list; P1 matches archline's `src/` and `bin/`.
The app slice can move `src/` to P0 when it joins an edit loop.
**Alternatives considered**: `--max-crap 30` as archline: looser than the tier limits the team lead asked for.

## R7: The lockfile

**Decision**: run `npm install` at the repository root in the worktree once `products/frontline/package.json` exists, then check that the `package-lock.json` diff adds only `products/frontline` and its own `node_modules` entries for the two tarballs, and that no file mode changed (`npm ci` set `+x` on two bin files before; they are reverted before each commit).
**Rationale**: CI runs `npm ci`, which fails on a lockfile that does not match the workspaces.
**Alternatives considered**: none; approved by the team lead.

## R8: Documentation

**Decision**: `products/frontline/README.md` (what it is, how to run it, the `front` annotations, the five checks, what is not in this slice), written through the docs-steward skill in maintain mode; its plan hash and exact edits go to the team lead for the owner's approval; `.documentation/project.json`'s root is set back to `.` before committing.
**Rationale**: the lane brief and the root AGENTS.md require docs-steward for doc changes.
**Alternatives considered**: a docs site page: the second slice (contract 3.4).
