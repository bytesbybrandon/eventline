# Research: Scope names to their context

## R1: Where names are matched today

- Decision: every consumer listed in FR-009 moves to the resolver; the list was built by grepping `lib/` for `views.find`, `commands.filter`, `.name ===` and box id templates (`cmd:`, `view:`, `policy:`, `bnd:`, `:view:`, `:shard:`).
- Rationale: a single missed lookup re-creates the silent pick the issue reports.
- Alternatives considered: rename repeated elements in place so every lookup keeps working unchanged; rejected because it changes JSON (Q4).

## R2: Where the resolver results live

- Decision: on the reference objects, with the non-enumerable, configurable, writable descriptor `lib/flows.js` uses for `matches`; box names come from an index stored non-enumerably on the model and looked up by kind, scope and name.
- Rationale: JSON stays unchanged; spread copies such as `{ ...pol, from: [pol.from[k]] }` share the fact objects, so the target survives; the kernel's read-only view reads non-enumerable properties through its proxy.
- Alternatives considered: a field on each element; rejected by review because copies of elements would lose it and JSON would grow.

## R3: Parse errors versus findings

- Decision: only a definition repeated in one scope is a parse error; every reference problem is a finding.
- Rationale: `lib/folder.js` parses each file alone before joining, so a cross-file reference cannot resolve while its file is alone.
- Alternatives considered: parse errors for ambiguous references; rejected for that reason.

## R4: Mapping a repeat error in a folder

- Decision: the `ParseError` carries `first`; `lib/folder.js` wraps the joined parse, maps `line` and `first` through `locate()`, and marks the error as mapped; `lib/commands/format.js` skips its own `locate()` for a mapped error.
- Rationale: today the joined parse is not wrapped, so a joined-only error would report a joined-text line.
- Alternatives considered: drop `format`'s `locate()`; kept, because it still maps other joined-only errors.

## R5: Dots in box ids

- Decision: no escaping. Mermaid and DOT use `n<i>` node ids (`lib/diagram/export.js`); link fragments go through `encodeURIComponent`, which keeps `.`; SVG attributes are escaped; the playground finds boxes by `dataset.id` through a Map and `find`, never a CSS selector.
- Rationale: read on main; tests pin each output.
- Alternatives considered: another separator such as `:`; rejected, the issue names `view:Management.ShortUrls`.

## R6: Bundle cost

- Decision: implement and measure in two steps (resolver, then rules with catalogue examples).
- Rationale: a throwaway prototype of the resolver, the dotted parse and one finding cost +547 bytes gzip (60,196 to 60,743 of 62,000); catalogue text is the next largest cost.
- Alternatives considered: shorter catalogue texts up front; deferred until a measurement shows a need, and then asked first.

## R7: Multi-arity boundaries

- Decision: removed by owner decision; `boundary-arity` compares with the one declaration.
- Rationale: one declaration per boundary per scope makes the repeat error uniform.
- Alternatives considered: allow differing keys; rejected by the owner.
