# Contract: frontline engine, front namespace and CLI

## Engine

```js
import { frontline, FRONT } from 'frontline';
const out = frontline(text, { parse, check, file: 'billing.dsl' });
// out.report: the printed text, ending in a newline
// out.html:   the wireframe page
// out.screens, out.coverage: the data of data-model.md, for tests and the app
```

- `parse` is `eventline-axi/parser`'s `parse`; it throws eventline's `ParseError` for a model that does not parse, and `frontline` lets it through.
- `check` is `eventline-axi`'s `check`, called once as `check(model, { extensions: [FRONT] })`.
- `file` is the name citations use; the CLI passes the model's basename.
- `FRONT` is `frontExtension()`, a frozen `kernel.defineExtension` result, namespace `front`, version `0.0.1`; the engine defines its own instance per call, whose rule captures the overlay `check()` built.
- `src/` imports the kernel as `import kernel from '@productline/kernel'`, as archline does, and never imports `eventline-axi`.

## front annotations

| Annotation | On | Value | Fact |
|---|---|---|---|
| `@front.message(CODE="text", ...)` | a command | one or more `CODE="text"` pairs separated by commas; `CODE` matches `[A-Z][A-Z0-9_]*`; text is double-quoted, `\"` for a quote | `message: { CODE: text }` |
| `@front.empty("text")` | a read model | one double-quoted string | `empty: text` |

A value of any other form gives the `front` finding `Expected @front.message(CODE="text", ...)` or `Expected @front.empty("text")` at the annotation's line, and no fact.

## front rules

`unoffered-command`, `unshown-read-model`, `unmessaged-refusal`, `list-without-empty`, `stale-front-fact`: tier `extension`, severity `info`, category `coverage`, each with a title, why and fix.
The first rule's check reports the findings of all five ids, one per entry of its coverage item, with the entry's line; check 2's timer-policy clause cites the policy's lines, such as `also read by a timer policy (billing.dsl:33-35)`, because the rule has no model text.

## CLI

```text
frontline <model.dsl> [--out <file.html>]
```

- Writes the page to `--out`, or to `<model basename without .dsl>.frontline.html` in the current directory, and prints the report to standard output.
- Exit 0 whenever the model parses, whatever the gaps; 1 for a model that does not parse (eventline's message and line on standard error, no file written) or for wrong arguments (the usage line); 74 when the model cannot be read or the page cannot be written (the file and the system error code on standard error).

## Printed text for billing.dsl

```text
frontline billing.dsl: 1 stated screen (InvoicesPage), 2 suggested (InvoiceStatusScreen, used by: Admin; OverdueInvoicesScreen, who reads it not stated)
wireframe: billing.frontline.html

Coverage
1. A command a person starts that no screen offers: refundInvoice (Admin, planned), billing.dsl:24.
2. A read model meant for people that no screen shows: cannot tell for InvoiceStatus (billing.dsl:29) and OverdueInvoices (billing.dsl:31), since neither has a trigger, @query or @projection; OverdueInvoices is also read by a timer policy (billing.dsl:34).
3. A refusal code with no message: AMOUNT_INVALID on InvoicesPage (billing.dsl:21).
   ALREADY_REFUNDED (billing.dsl:26) is reported under item 1, since no screen can cause it yet.
4. A list with no empty state: nothing to check, since no read model says returns=list or page.
5. A screen element that names something the model no longer has: none.

Other gaps
- accountId is typed in by the person, since nothing on the screen supplies it (billing.dsl:19).
- Admin has no screen (billing.dsl:10).
- The model has no flow, so the prototype has no path.

eventline findings
- command-inputs: Command "Customer -> openInvoice" lists no facts it needs (fine for a command that creates something) (billing.dsl:19)
- command-trigger: Command "Admin -> refundInvoice" does not say what is used to reach it (add: @trigger(type=ui, name="...")) (billing.dsl:24)
- policy-guard: Policy on "invoice-opened" has an unguarded rule (billing.dsl:44)
```

The `wireframe:` line names the path written; the eventline lines are `check`'s findings except the five coverage rule ids (so a malformed `@front` annotation or a kernel finding prints there once), in `check`'s order, with each finding's own line.
On `billing-front.dsl` item 3 reads `none` followed by the same `ALREADY_REFUNDED` note.
With line 22's code renamed to `AMOUNT_NOT_POSITIVE`, item 3 reads `AMOUNT_NOT_POSITIVE on InvoicesPage (billing-front.dsl:22).` and item 5 reads `the message on openInvoice names AMOUNT_INVALID, which the model no longer has (billing-front.dsl:21).`
