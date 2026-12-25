# Assessment: eventline-axi-toon

- Slug: eventline-axi-toon
- Date: 2026-12-25
- Source: report relayed in this session (no URL); found while making archline-axi print TOON that a decoder reads
- Verdict: valid
- Severity: medium

## Report

No URL was given, so no fetch decision applies.
The report, quoted from the request:

> eventline-axi's TOON output is not valid TOON.
> The archline-axi lane decoded every view with the reference @toon-format/toon decoder and found three faults that come from eventline-axi's `products/eventline/lib/output.js` and its hand-written help block:
> (1) blocks like `counts[5]:` and `help[N]:` are `[N]` arrays of plain lines, which the decoder refuses ("Expected N list-form items");
> (2) table cells holding an unquoted `:` (or other TOON-significant characters) break tabular rows;
> (3) quoting is CSV-style `""` instead of TOON's `\"` escapes.
> Match the archline-axi behaviour (`products/archline/bin/output.mjs` on `feat/archline-axi`): a `scalar` that quotes a string when TOON would misread it, objects as TOON objects, hints as TOON lists of `  - ` items.

## Symptom

Observed: 29 of the 94 TOON views eventline-axi prints for the repository's seven examples are refused by the reference decoder, and several that decode come back with the wrong shape (a list as one string) or would change type (a string as a number or boolean).
Expected: every TOON view decodes, and decodes to the same values the `-f json` view holds.

## Reproduction

On `origin/main` at `e2865c2`, with `@toon-format/toon` 4.4.0 installed only in a scratch folder outside the repository (never a dependency).
The scratch script runs, for each of the seven `examples/*.dsl`, the home view, `parse`, `actors`, `commands`, `events`, `readmodels`, `boundaries`, `policies`, `triggers`, `scenarios`, `validate`, `validate -p eventmodeling` and `deps` on the first event, plus `rules`, `rules -p eventmodeling` and the no-file view, and decodes each with `decode(out, { strict: true })`.

```
views: 94, decoded: 65, refused: 29
- 1x Line 2: Expected 2 list-form items, but got 0          (no file)
- 1x Line 95: Expected 1 list-form items, but got 0         rules
- 1x Line 19: Expected 1 list-form items, but got 0         rules -p eventmodeling
- 7x Line 4: Expected 7 list-form items, but got 0          home, every example
- 7x Line 3: Expected 7 list-form items, but got 0          parse, every example
- 10x Line 4: Unexpected characters after closing quote     validate, validate -p eventmodeling
- 1x Line 2: Unexpected characters after closing quote      policies payment-webhook.dsl
- 1x Line 5: Unexpected characters after closing quote      validate -p eventmodeling payment-webhook.dsl
```

A small model (`system` with two `constraint:` lines, a service with `team: payments, region: eu`) shows the faults the examples do not reach:

```
$ eventline-axi parse shop.dsl            # after fixing counts[7]: by hand
-> REFUSED: Line 16: Duplicate sibling key "constraint"
$ eventline-axi actors shop.dsl
  service,Billing,,,,,payments,,region: eu
$ eventline-axi deps shop.dsl item-added
-> DECODED {"deps":{"entity":"item-added","kind":"event","dependsOn":"command:addItem","dependedBy":"command:charge"}}
```

The `region: eu` cell decodes here only because it is not the first cell; the same cell first in a row is refused (`decode('t[1]{a,b}:\n  x:y,z')` gives `Expected 1 tabular rows, but got 0`).
`dependsOn` and `dependedBy` decode as one string, not a list, and with two entries as `"command:a,view:b"`.

## Suspected Code Paths

- `products/eventline/lib/output.js:67` `_cell`: quotes only on `,`, `"` or a newline, and escapes `"` as `""` (faults 2 and 3).
- `products/eventline/lib/output.js:106` `formatObject`: prints `k: v` with no quoting, and an array as `String(array)`, so `deps` loses its lists.
- `products/eventline/lib/summary.js:65` `countLines`: `counts[N]:` over `key: value` lines, an object written as a list header (fault 1).
- `products/eventline/lib/summary.js:41` `systemLines`: unquoted values, and one `constraint:` key per constraint, so two constraints are duplicate keys.
- `products/eventline/bin/eventline-axi:234` `printHome` and `:246` `printHelp`: `help[N]:` over plain lines (fault 1).
- `products/eventline/lib/commands/rules.js:43`: the same `help[1]:` block.
- `products/eventline/test/cli-commands.test.js:142` and `:143`: assert the old `counts[7]:` and unquoted `system:` text.
- `products/eventline/site/index.html:330`, `products/eventline/docs/CONSISTENCY.md:57` and `:227`: show the old output.
- `products/eventline/site/eventline.js`: bundles `lib/summary.js` (through `lib/rules/core.js`), so it is rebuilt.

## Root Cause Hypothesis

Confidence: high.
`lib/output.js` writes CSV-style cells, not TOON scalars, and the hand-written blocks use TOON's `[N]` list header for an object and for plain lines.
TOON quotes a string when it is empty, has edge spaces, reads as `true`, `false`, `null` or a number, starts with `-`, or contains `, : " \ [ ] { }` or a control character, and escapes with `\\ \" \n \r \t`; eventline-axi does none of this.

## Proposed Remediation

Preferred, matching archline-axi's `bin/output.mjs` without importing across products:
- `lib/output.js`: export a `scalar(val)` with archline's quoting test and escapes; `_cell` uses it; `formatObject` prints each value with `scalar` and an array as a TOON inline list, `key[N]: a,b` with each item a `scalar`.
- `lib/summary.js`: `countLines` prints `counts:` (a TOON object); `systemLines` prints values with `scalar` and the constraints as a `constraints[N]:` list of `- ` items.
- `bin/eventline-axi` and `lib/commands/rules.js`: `help[N]:` blocks become TOON lists, each line `  - <scalar>`.
- New test `test/toon-output.test.js`, no new dependency: `scalar` cases (each quoting trigger, each escape, plain strings untouched); and every TOON view on every example checked directly: each `name[N]:` list has N `- ` items, each `name[N]{cols}:` table has N rows of exactly that many cells, every unquoted value or cell is one TOON would read as itself, quoted strings use only TOON escapes, no `""`, and no repeated key at one level.
- Update `test/cli-commands.test.js`, `EVENTLINE-AXI.md` (a line saying what TOON quoting means), `docs/CONSISTENCY.md`, `site/index.html`; run `node scripts/build-site.js` and report bundle sizes.

Files likely to change: `products/eventline/lib/output.js`, `lib/summary.js`, `lib/commands/rules.js`, `bin/eventline-axi`, `test/toon-output.test.js` (new), `test/cli-commands.test.js`, any other test asserting the old text, `EVENTLINE-AXI.md`, `docs/CONSISTENCY.md`, `site/index.html`, `site/eventline.js`.
No P0 function changes (`output.js` and `summary.js` are P1), so no bench.

Alternative: make the committed test depend on `@toon-format/toon` as a dev dependency; rejected because the request asks for no new dependency, and a direct check of the rules is enough.

Not in scope, left as is: `--help` (commander's usage text), `format` (prints `.dsl` text and file names), and `diagrams` (a `wrote N files` message), which are not TOON views; the empty state `name: 0 results`, which decodes and matches archline-axi; the `text` and `json` formats.

## Risks

- Anything that greps eventline-axi's TOON text changes: strings with spaces stay bare, but cells such as `"accountId,amount"` keep their quotes while `"Command ""x"""` becomes `"Command \"x\""`, `region: eu` becomes `"region: eu"`, `counts[7]:` becomes `counts:`, `constraint:` lines become a `constraints[N]:` list, and `deps` lists become inline lists. The owner is the only user, so no compatibility shim.
- `lib/summary.js` requiring `lib/output.js` puts `output.js` in the browser bundle; it is pure, and the size change is reported.

## Open Questions

None.
