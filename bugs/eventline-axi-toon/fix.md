# Fix: eventline-axi-toon

- Slug: eventline-axi-toon
- Date: 2026-12-25
- Attempt: 1
- Status: applied

## Summary

- `lib/output.js` exports `scalar`, archline-axi's quoting test and escapes: a string is quoted when it is empty, has edge spaces, reads as `true`, `false`, `null` or a number, starts with `-`, or contains `, : " \ [ ] { }` or a control character, and escaped with `\\ \" \n \r \t`.
- Table cells go through `scalar`; an absent or empty cell stays bare, which TOON reads as `""` (option A, approved).
- `formatObject` prints each value with `scalar`, and an array as a TOON inline list, `dependsOn[2]: "event:a","view:b"`, or `dependsOn[0]:` when empty.
- `counts[7]:` becomes the TOON object `counts:`; the `system:` values go through `scalar`, and its constraints become a `constraints[N]:` list instead of one repeated `constraint:` key.
- Every `help[N]:` block is a TOON list of `  - ` items, from one `hints` helper in `lib/output.js`, used by the home view, the no-file view and `rules`.
- The `file:` line of the home view and `parse`, and the no-file view's `error:` line, go through `scalar`.

## Changes

| File | Change | Note |
|---|---|---|
| `products/eventline/lib/output.js` | `scalar`, `cell`, `hints`; `toon` and `formatObject` use them; CSV `_cell` removed | `formatObject` budget header updated to the measured CC 6, 88.9%, CRAP 6.0 |
| `products/eventline/lib/summary.js` | `countLines` prints `counts:`; `systemLines` quotes values and lists constraints | requires `./output`, so `output.js` joins the browser bundle |
| `products/eventline/bin/eventline-axi` | home and no-file help blocks through `hints`; `file:` and `error:` through `scalar` | |
| `products/eventline/lib/commands/rules.js` | help block through `hints` | |
| `products/eventline/lib/commands/parse.js` | `file:` through `scalar` | deviation 1 |
| `products/eventline/test/toon-output.test.js` | new | see below |
| `products/eventline/test/cli-commands.test.js` | expectations: `counts:`, quoted `"critical: true"`, quoted `external`, `constraints[1]:` list | |
| `products/eventline/test/repeated-commands.test.js` | `deps` list expectation as an inline list | |
| `products/eventline/test/sidecars.test.js` | `validate` expectations: `\"` escapes, quoted `"file:line"` cells | |
| `products/eventline/package.json` | measure allow list: `validate.js run` removed, `unsourcedEventFields` lowered to 28.2 | the new test covers more of both; `npm run measure` asked for both |
| `products/eventline/site/eventline.js` | rebuilt by `node scripts/build-site.js` | |

## Tests Added or Updated

`products/eventline/test/toon-output.test.js`, four tests, no new dependency:
- `scalar` quotes each trigger, escapes each escape, and leaves plain strings, numbers, booleans and null alone.
- A small structural checker (`faults`) for the TOON shapes eventline-axi prints, with a self-test that it refuses each old fault: an `[N]` header over key lines, CSV `""` quoting, an unquoted `:` cell, a repeated key.
- Every TOON view (home, `parse`, the eight listings, `validate`, `validate -p eventmodeling`, `deps` on the first event, command and read model) on the seven examples, on a model with every shape (system lines, services, workers, tags, flows, scenarios, strings with `: , " [`) and on a two-file folder (`file:line` cells), plus `rules`, `rules -p eventmodeling` and the no-file view: each must print something and have no fault.
- The exact shapes of `counts:`, `system:` with `constraints[2]:`, `help[6]:`, `deps` inline lists (one and empty), a quoted attributes cell and a quoted `"a.dsl:N"` cell.

## Pre-fix Failure Evidence

The new test against the unfixed code (`node --test test/toon-output.test.js` in `products/eventline`):

```
not ok 1 - scalar quotes a string TOON would misread ...   error: 'scalar is not a function'
ok 2 - the checker itself refuses each fault eventline-axi used to print
not ok 3 - every TOON view ... reads as TOON              315 faults:
    184 not a list item TOON reads     (counts[7]: and help[N]: blocks)
     70 cell TOON would misread        (CSV "" quoting, unquoted a.dsl:1, [...])
     59 value TOON would misread       (deps lists, external with commas, error: line)
      2 repeated key constraint
not ok 4 - the views print TOON objects and lists ...
# pass 1
# fail 3
```

## Local Verification

- `node --test test/toon-output.test.js`: pass 4, fail 0.
- `npm test` from the root: every workspace passes; eventline 999 of 999.
- Reference decoder, `@toon-format/toon` 4.4.0 in a scratch folder only, strict mode, 135 views (the 94 on the examples plus the every-shape model and the folder), each also compared with `-f json` (table cells on shared columns, and the whole `deps` object):

```
main e2865c2:  views: 135, decoded: 97, refused: 38, values differing from json: 24
this branch:   views: 135, decoded: 135, refused: 0, values differing from json: 0
```

The 24 differences on main are the `deps` lists, which decoded as one string.

- `npm run measure` in `products/eventline`: exit 0, no allow-list notes after the two updates.
- `node scripts/bench.js`: `output.js` and `summary.js` are P0 by the measure tiers, so both runs, taken one after the other; the parse, check, board and loop paths do not call the changed code, and the differences are noise.

Before (main):

```
scale      bytes    parse ms  check ms  board ms  loop ms   format ms
1x         2352     1.35      1.09      2.78      3.62      1.64
10x        23754    2.50      2.63      28.84     21.54     7.90
50x        121234   8.75      14.05     217.06    216.15    33.71
50x+@link  121313   9.03      15.77     228.44    225.08    28.34
50x+@board 121316   13.61     34.22     232.81    202.35    28.77
50x-shared 120638   10.62     11.36     200.46    220.85    35.35
site/eventline.js: 52022 bytes gzip, limit 62500
site/diagrams.js: 4884 bytes gzip, limit 8000
site/format.js: 2254 bytes gzip, limit 4000
```

After:

```
scale      bytes    parse ms  check ms  board ms  loop ms   format ms
1x         2352     1.07      1.17      3.11      2.19      0.95
10x        23754    1.82      2.52      22.55     18.89     8.43
50x        121234   11.91     11.85     236.18    255.54    36.94
50x+@link  121313   8.48      11.03     234.15    251.13    36.50
50x+@board 121316   9.49      31.74     196.94    200.21    25.25
50x-shared 120638   12.22     13.75     219.29    209.63    32.19
site/eventline.js: 52645 bytes gzip, limit 62500
site/diagrams.js: 4884 bytes gzip, limit 8000
site/format.js: 2254 bytes gzip, limit 4000
```

Bundles: `site/eventline.js` 52,022 to 52,645 bytes gzip (limit 62,500), because `summary.js` now requires `output.js`; `site/diagrams.js` 4,884 and `site/format.js` 2,254, unchanged.

The scratch decoder script, kept here because the scratch folder may be cleared (`node decode-all.mjs <worktree> [extra .dsl files or folders]`):

```js
// Decode every eventline-axi TOON view with the reference decoder (strict), and compare what it reads with -f json.
// Usage: node decode-all.mjs <worktree> [extra .dsl files or folders...]
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { decode } from '/tmp/claude-1002/s/330854478502/scratchpad/toon-dec/node_modules/@toon-format/toon/dist/index.mjs';
const [root, ...extra] = process.argv.slice(2);
const ev = `${root}/products/eventline`;
const bin = `${ev}/bin/eventline-axi`;
const run = (args) => { try { return execFileSync('node', [bin, ...args], { cwd: ev, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return e.stdout; } };
const LISTS = ['actors', 'commands', 'events', 'readmodels', 'boundaries', 'policies', 'triggers', 'scenarios'];
const views = [['(no file)', []], ['rules', ['rules']], ['rules -p eventmodeling', ['rules', '-p', 'eventmodeling']]];
const models = [...readdirSync(`${ev}/examples`).filter((x) => x.endsWith('.dsl')).map((f) => `examples/${f}`), ...extra];
for (const p of models) {
  views.push([`home ${p}`, [p]]);
  for (const c of ['parse', ...LISTS, 'validate']) views.push([`${c} ${p}`, [c, p]]);
  views.push([`validate -p eventmodeling ${p}`, ['validate', p, '-p', 'eventmodeling']]);
  const j = JSON.parse(run(['parse', p, '-f', 'json']));
  for (const e of [j.events[0], j.commands[0], j.views[0]]) if (e) views.push([`deps ${p} ${e.name}`, ['deps', p, e.name]]);
}
let ok = 0, bad = 0, mismatched = 0;
const fails = {};
const note = (m, n) => (fails[m] ||= []).push(n);
for (const [name, args] of views) {
  const out = run(args);
  if (!out || !out.trim()) { bad++; note('no output', name); continue; }
  let d;
  try { d = decode(out, { strict: true }); ok++; } catch (e) { bad++; note(e.message, name); continue; }
  // what the decoder read against the json view, where both have the value
  const cmd = args[0];
  if (cmd === 'deps') {
    const j = JSON.parse(run([...args, '-f', 'json']));
    if (JSON.stringify(d.deps) !== JSON.stringify(j)) { mismatched++; note('deps differs from json', name); }
  } else if (LISTS.includes(cmd) || cmd === 'rules') {
    let j = JSON.parse(run([...args, '-f', 'json']));
    if (!Array.isArray(j)) j = j.actors;
    const key = Object.keys(d)[0];
    const rows = Array.isArray(d[key]) ? d[key] : [];
    rows.forEach((r, i) => {
      for (const [k, v] of Object.entries(r)) {
        const jv = j[i] && j[i][k];
        if (jv === undefined || jv === null || typeof jv === 'object') continue;
        if (String(jv) !== String(v)) { mismatched++; note(`cell differs from json (${k}: ${JSON.stringify(jv)} vs ${JSON.stringify(v)})`, name); }
      }
    });
  }
}
console.log(`views: ${views.length}, decoded: ${ok}, refused: ${bad}, values differing from json: ${mismatched}`);
for (const [m, ns] of Object.entries(fails)) console.log(`- ${ns.length}x ${m}\n    e.g. ${ns.slice(0, 4).join('; ')}`);
```

## Deviations from Assessment

1. `lib/commands/parse.js` and the home view's `file:` line, and the no-file view's `error:` line, also go through `scalar`; a path or message with `:` or edge spaces needs it (approved).
2. Empty cells stay bare rather than `""`; the committed test checks "no bad escape inside a quoted string" instead of "no `""`" (approved).
3. The decoder check and the committed test require non-empty output per view, so a view that printed nothing cannot count as read (approved).
4. `products/eventline/package.json`: the measure allow list lost one entry and lowered another, because the new test raised coverage of `validate.js run` and `unsourcedEventFields`.

## Follow-ups

- `name: 0 results` empty states decode as a string, not an empty list; archline-axi prints them the same way, so a change belongs to both tools.
- `--help`, `format` and the `diagrams` "wrote N files" message are not TOON views and were left alone.
