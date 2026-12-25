# frontline

Draws the screens an eventline event model states as a plain wireframe, and reports what the model leaves unsaid about them.
It is for engineers who have an event model and no designer.

This is the first slice: a CLI that reads one `.dsl` file, prints a coverage report and writes one self-contained HTML wireframe.
In the productline app, frontline becomes the Screens aspect; the clickable prototype comes in a later slice.

## Run it

frontline is private and not published to npm yet.
Run it from a clone of the productline repository, after `npm install` at the repository root.

```bash
node products/frontline/bin/frontline.mjs products/frontline/test/fixtures/billing.dsl
```

It prints the report and writes `billing.frontline.html` in the current directory; `--out <file.html>` writes it elsewhere.
Open the file in any browser: it loads nothing from the network, and every element links to the model line it comes from.
The exit code is 0 whenever the model parses, whatever the report finds; it is 1 for a model that does not parse or wrong arguments, and 74 when a file cannot be read or written.

## What it draws

- A screen exists only where a `@trigger(type=ui, name=...)` names it, with the commands and read models that trigger names.
- A command becomes a form: its parameters as inputs, a button, one refused state per `reject CODE` and a succeeded state.
- A read model becomes a block of its fields, drawn as one record, rows, or rows with page controls, from its `@query(returns=...)`.
- Loading and not-found states are frontline conventions, drawn with a "convention" tag.
- Every read model with no ui trigger and no `@projection` gets a suggested screen, with the `@trigger` lines that would make it real.
- Commands run by a worker or policy, or reached only by an endpoint, cli or agent trigger, get no screen.
- Anything the model leaves unsaid is drawn as a gap and listed, never filled in.

## The coverage report

The report lists five checks, in this order:

1. A command a person starts that no screen offers.
2. A read model meant for people that no screen shows.
3. A refusal code with no message.
4. A list with no empty state.
5. A screen element that names something the model no longer has.

After them come the other gaps and eventline's own findings for the model.
The five checks are also rules of the `front` extension, so `check(model, { extensions: [FRONT] })` reports them.

## The front annotations

frontline owns the `front` namespace, defined with `@productline/kernel`.

| Annotation | On | Example |
| :--- | :--- | :--- |
| `@front.message(CODE="text", ...)` | a command | `@front.message(AMOUNT_INVALID="Enter an amount above zero")` |
| `@front.empty("text")` | a read model | `@front.empty("No tweets yet")` |

A message clears check 3 for its code, and empty-state text clears check 4.
A value of another form is reported as a `front` finding and draws nothing.
The `.front` sidecar file beside the model, the documented home of these facts, comes in a later slice.

## For contributors

- The engine in `src/` is pure: it takes eventline's `parse` and `check` as arguments and touches no file, so the productline app can share it; only `bin/frontline.mjs` reads and writes files.
- `npm test` here runs the tests; `npm run measure` holds every function to its tier's CC and CRAP limits.
- The owner's build contract is [specs/068-frontline/contract.md](../../specs/068-frontline/contract.md), with its worked examples in [specs/068-frontline/examples/](../../specs/068-frontline/examples/).

## License

MIT. See [LICENSE](./LICENSE).
