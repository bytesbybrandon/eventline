# Research: service docs, keyword rules, docs examples

## R1. Where the list lives
- Decision: `lib/keywords.js`, exported from `lib/index.js` as `KEYWORDS`.
- Rationale: shared by the CLI, the playground bundle and the docs site, which already requires `lib/index.js`.
- Alternatives considered: a site JSON file (unreachable from the docs module without a second loader); parser-owned data (ties editor data to the P0 loop).

## R2. Tying the list to the parser
- Decision: `test/keywords.test.js` parses each keyword example and requires the declaration it names to appear in the model, parses each name example and requires a command issued by that word, and compares the `w === '<word>'` set in `FORMS` with the list's words.
- Rationale: catches shape drift and word drift without exporting parser internals.
- Alternatives considered: making `FORMS` read the list (larger P0 refactor, not required by the spec).

## R3. Brace-less actor and service
- Decision: the `FORMS` guards for `actor` and `service` become "a name follows"; `parseActor` and `parseService` read `{ ... }` only when the next token is `{`.
- Rationale: matches the approved keyword table; `actor -> go()` still falls through to the command form because `->` is not a name.
- Risk: a model that writes `actor Name` followed by something other than `{` or a new statement now parses differently; no example in `docs/` or `examples/` does that today, checked by the full suite.

## R4. Editor shapes
- Decision: each list entry carries `after`, a regular-expression source used as a lookahead after the word: `system`, `context`, `boundary`, `view`, `readmodel`, `actor`, `service` need a name (`readmodel` also excludes `from [`); `scenario` needs `"`; `policy` needs `Name =`; `event` needs an event name other than `from` then `{`, `//` or end of line; `every` needs a number and a unit; `cron` needs `"`; `from` needs `[`.
- The playground `HEAD` and the grammar's `declaration` and `eventDeclaration` patterns are rewritten to those shapes; the grammar keeps `event` in its own rule so event names keep their color.
- `from` keeps its existing in-statement highlighting through the `clause` rule and `TOKEN`; the statement shape is the same, so no visible change.

## R5. Completion
- Decision: once at load, add `snip(word, word + ' ', word.length + 1)` for each keyword without a custom snippet; change the `service` snippet to `service ` with no attributes (FR-007).

## R6. Service docs content
- Decision: a "Services" section in `docs/ACTORS.md` with the form, free-form attributes, an example issuing a command, an example named as a policy worker, the decision rule, and the effects from spec FR-003; reword the page intro and replace internal-component actor examples (`actor Service`, `actor PaymentService`) with `service` or remove them; one paragraph in `docs/LANGUAGE.md` section 6.
- Facts from code: `actorKind` returns `service` (no `unknown-actor` in `lib/rules/core.js`); `people` in `lib/diagram/system.js` draws a service node; containers and dataflow draw a same-named worker as the service; deployment does not (queued).

## R7. Docs example check
- Decision: `test/docs-examples.test.js` scans every fenced block in `docs/*.md` that the docs site tags as eventline (`looksLikeEventline` from `docs-site/src/code/eventline-source.mjs`, applied to untagged or `text` blocks, the same rule as `tagEventline`).
  A block whose first line is `// fragment` or `// counterexample` is skipped; every other such block must parse and `check` with no `error` findings.
- Rationale: reuses the docs site's own notion of an eventline block; the marker comment is visible to readers.
- Warnings and info findings are allowed (spec FR-009 says error-level).
- Non-eventline blocks such as the grammar listing are out of scope because the docs site does not treat them as eventline; if `looksLikeEventline` flags one, it gets a marker or a different fence language.

## R8. Writing rules check
- Decision: the same test fails on any em dash (U+2014) in `docs/*.md`, and on a prose line (outside code fences and tables) that contains a sentence end followed by a capital letter (`[.!?] [A-Z]`), with an allowlist for abbreviations such as `e.g.` and `i.e.`.
- Rationale: a cheap, deterministic proxy for one sentence per line.
