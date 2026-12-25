# Contract: the frontline-axi command line

**Date**: 2026-12-25

The spec's FR-006 to FR-023 are the contract; this page lists each invocation's output in one place.
`<model>` is one `.dsl` file.

| Invocation | Flags | stdout (TOON) | stdout (JSON) | Exit |
|---|---|---|---|---|
| `frontline-axi` | `-f` | `models[N]{file}:` or `models: 0 results`, blank line, `next_step[N]:` | `{ models, next_step }` | 0 |
| `frontline-axi <model>` | `-f` | `description`, `model`, blank line, `counts:`, blank line, `next_step[N]:` | `{ model, counts, next_step }` | 0, or FR-013 |
| `screens <model>` | `-f` | `screens[N]{name,kind,used_by,parts}:`, blank line, `copy[N]{screen,trigger}:`, blank line, `no_screen[N]{name,by,line}:` | `{ screens, no_screen }` | 0, or FR-013 |
| `check <model>` | `-f` | `check: N finding(s) in <file>`, blank line, `findings[N]{kind,severity,rule,message,line}:` | `{ coverage, otherGaps, findings }` | 0, 1 on an unaccepted error finding, or FR-013 |
| `check <model> -f text` | | contract 1.5's report, without the `wireframe:` line | | as above |
| `draw <model> -o <file.html>` | `-f`, `-o` | `draw:` object with `wrote` and `screens` | `{ wrote, screens }` | 0, 2 without `-o` or with `-o` naming the model, or FR-013 |
| `rules` | `-f` | `rules[5]{id,severity,category,title}:` | `[{ id, severity, category, title, why, fix }]` | 0 |
| `--version`, `-v` | | the version | | 0 |
| `--help`, `-h`, `help` | | `description`, `commands[N]{usage,does}:` with one `frontline-axi [<model>]` row for the listing and the home view, `flags[3]:` | | 0 |
| `help <command>`, `<command> --help` | | `usage`, `does`, `flags[N]:` | | 0 |

Text output, except `check -f text`, prints the same blocks through the encoder's text form.
An accepted finding has severity `accepted` and ` (accepted: <reason>)` after its message in every format.

stderr carries only `error: <message>`, optionally followed by `help[N]:` and its lines; FR-013 gives every message and exit code.

For `billing.dsl` the home view is:

```text
description: "Screens an eventline model states, and what it leaves unsaid about them"
model: billing.dsl

counts:
  stated_screens: 1
  suggested_screens: 2
  coverage: 4
  gaps: 3
  errors: 0
  warnings: 0
  infos: 3

next_step[3]:
  - Run `frontline-axi screens billing.dsl` to list the screens and the @trigger lines of 2 suggested screen(s)
  - Run `frontline-axi check billing.dsl` to see the 10 finding(s)
  - Run `frontline-axi draw billing.dsl -o billing.frontline.html` to write the wireframe
```

The goldens recorded from the real run (SC-001) are the exact form; this block fixes the shape.
