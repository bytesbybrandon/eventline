# Research

All measured on 2026-12-25 against `main` at `9b7a072`, on Node 22 under WSL2.

## R1: names while the text does not parse

Each example model was cut at the caret, dropping the rest of the line, at 1,313 places where a word, bracket or comma ends.

| Names from | Places where it works |
|---|---|
| The whole text | 243, 18.5% |
| The text with the statement at the caret blanked | 1,299, 98.9% |

The other 14 are the opening lines of a context, whose closing brace is then left alone, and a policy with two rules cut in the second.
A context's opening line can be handled by leaving its braces in place; the rest falls back to the last text that parsed.
Finding the statement, blanking it and parsing again took 2.4 ms (95th percentile 3.0) at 26.7 kB.
At 121 kB the parse that fails took 5.6 ms and the one that follows 7.0 ms (95th percentile 10.2 and 10.1), without finding the statement.

Rejected: a scan for names by pattern, which would be a second grammar; making the parser recover from errors, which changes a P0 file for a gain this already gives.

## R2: what the parser refuses

Each of the 30 annotations was parsed in 13 places, with a value and bare.
The parser accepts any annotation in almost any place, so "it parses" does not mean "it belongs", and neither does "no error finding": an actor among an event's fields brings no finding at all, and an event in `from [` only a warning.
The table needs its own `on`, taken from what the rules, the diagrams and the docs read.
It refuses, each case run:

- `@id` and every namespaced annotation on a fact, a source or a recorded event;
- `@id`, `@append`, `@conflict`, `@returns`, `@awaits`, `@update`, `@tags` and `@split` written bare where they are read, so each is inserted with a value;
- a second `@id`, `@append`, `@conflict`, `@returns`, `@position`, `@awaits`, `@update`, `@split` or `@tags` on one statement;
- `@split` on a command that names a boundary, and `@tags` on an event with no field list.

## R3: weight

| File | gzip today | With a draft of the table |
|---|---|---|
| `site/eventline.js` | 54,071 of 62,500 bytes | 55,719 |
| `site/app/complete.js`, not minified | 2,392 bytes | to be measured |

No limit is crossed.
productline's `/` was 265.93 kB of 285 when this began.
It bundles `complete.js` and the word table from the workspace, and the parser from the published package, so `complete.js` must not import the parser: it would be a second copy.

## R4: speed today

`suggest` alone takes 0.01 ms at 2.4 kB with 29 names, and 0.11 ms (95th percentile 0.38) at 25 kB with 1,303 names.
`node scripts/bench.js` before any change:

| Scale | Bytes | parse | check | board | loop | format |
|---|---|---|---|---|---|---|
| 1x | 2,352 | 0.72 | 0.64 | 2.01 | 2.01 | 0.97 |
| 10x | 23,754 | 1.75 | 2.14 | 16.98 | 13.57 | 5.14 |
| 50x | 121,234 | 6.05 | 9.92 | 136.03 | 136.68 | 23.34 |

`suggest` measures 12 paths today against a limit of 8.
Neither the bench nor the measured-functions check covers `site/app/`.
`scripts/measure.js` takes `site/app/complete.js` as it is, so PR A adds that file to the package's measured paths and a completion column to the bench.

## R5: does a new release have to be published?

No, for completion in either app: both take the logic and the table from the workspace.
eventline-axi's version still rises with PR B, because the package gains the table; that is set at release.

## R6: what a model says about its extensions

`extension front { ... }` reaches the model as its namespace, its raw text and its lines.
The language reference says eventline does not read the text; each tool has its own syntax inside, so there are no annotation names to take from it, and reading it would make eventline depend on every tool.
Each element does carry its own namespaced annotations, with namespace, name and raw text, so the ones in use cost one more loop over the parsed model.
