# Quickstart: frontline-axi

**Date**: 2026-12-25

From the repository root, after `npm install`, in `products/frontline/test/fixtures`:

```bash
B=../../bin/frontline-axi.mjs
node $B                                   # the models here, with next steps
node $B billing.dsl                       # counts and next steps
node $B screens billing.dsl               # screens, the @trigger lines to copy, elements with no screen
node $B check billing.dsl                 # coverage, other gaps and findings, with lines
node $B check billing.dsl -f text         # contract 1.5's report, word for word
node $B draw billing.dsl -o /tmp/billing.frontline.html   # the wireframe
node $B rules -f json                     # the five front rules with why and fix
node $B --version
```

The contract's section 7 demo, as frontline-axi runs it:

1. `draw billing.dsl -o billing.frontline.html` and open the file: InvoicesPage as in contract 1.5, with line links.
2. `check billing.dsl -f text`: the five-item report of 1.5.
3. `check billing-front.dsl`: no `unmessaged-refusal` row for `AMOUNT_INVALID`.
4. Change `reject AMOUNT_INVALID` on line 22 of a copy of `billing-front.dsl` to `reject AMOUNT_NOT_POSITIVE`, then `check` it: a `stale-front-fact` row at line 21 and an `unmessaged-refusal` row for `AMOUNT_NOT_POSITIVE` at line 22.

Once published: `npx -y frontline-axi billing.dsl`.
