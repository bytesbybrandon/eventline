# Research: service docs and keyword source

## R1. Where the single list lives

- Decision: `lib/keywords.js`, exported from `lib/index.js` as `KEYWORDS`.
- Rationale: the library is already the shared code for the CLI, the playground (through the `site/eventline.js` bundle) and the docs site (`eventline-source.mjs` requires `lib/index.js`).
- Alternatives considered: a JSON file under `site/` (not reachable from the docs-site module without a second loader); a list in the parser (would tie editor data to the P0 parse loop).

## R2. How the list stays tied to the parser

- Decision: a test reads `lib/parser.js`, collects the statement words in `FORMS` (`w === '<word>'`), removes the documented non-editor words `every`, `cron` and `from`, and requires the result to equal the words in `KEYWORDS`.
- Rationale: catches a keyword added to the parser alone without exporting parser internals or touching the P0 parse path.
- Alternatives considered: making `FORMS` read the list (P0 refactor, out of scope); parsing a sample per keyword only (does not catch a parser-only addition).

## R3. Which features derive and which are test-checked

- Decision: completion and the docs code recognizer build from `KEYWORDS`; the playground highlighter and the docs grammar keep their literal patterns and are checked by a table-driven test.
- Rationale: completion loads after `eventline.js` in `site/app/index.html` and can require the module in Node; the recognizer already requires the library.
  The playground highlighter runs before its library is lazily loaded on the home page, and the grammar is a static JSON file used by Expressive Code at docs build time.
- Alternatives considered: deriving everything (see plan Complexity Tracking); test-checking everything (misses SC-003 for all four).

## R4. Guard shapes

- Decision: each keyword carries `after`, a regular-expression source for the text that must follow it, mirroring the parser: `service` and `actor` need `Name {`, `policy` needs `Name =`, `event` needs an event name, `scenario` needs a quoted title, the rest need a name.
- Rationale: the PR #80 rule that `service -> go()` is not a keyword applies to every guarded word.
- Alternatives considered: word-only list (would reintroduce false keyword coloring).

## R5. Snippet for a keyword without a custom body

- Decision: completion appends `snip(word, word + ' ', word.length + 1)` for each keyword with no custom snippet, once at load.
- Rationale: any new keyword gets completion with no edit to `complete.js`; custom bodies still win.

## R6. Service docs content

- Decision: a "Services" section in `docs/ACTORS.md` with form, free-form attributes, an example, choice guidance, and the three observable effects; one sentence plus link in `docs/LANGUAGE.md` section 6.
- Rationale: matches the spec assumption of no new page, so the docs-site page map is unchanged.
- Facts taken from code: `actorKind` returns `service` for a declared service so `unknown-actor` is not raised (`lib/model.js`, `lib/rules/core.js`); the system diagrams draw a service node with its commands (`lib/diagram/system.js` `people`); a policy worker with a service's name is drawn as that service in the containers and dataflow views.
