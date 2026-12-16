# Research: refusal exports

## R1: Where refusals are gathered

Decision: `refusalsOf(cmd)` replaces `rejectsOf(cmd)` and walks `cmd.branches` of the command group, building per code, in first-seen order, `{ guards, default }` with guards compared by full text.
Rationale: command groups are keyed by command name, so one group already holds every declaration and actor that shares the `cmd:<name>` box in declaration then branch order (today's merged `rejects INVALID, NOPE, BLOCKED` confirms it); `always` never refuses, so `Model.recordings` is not needed.
Alternatives considered: gather in a separate pass like #63's `routesByBox`, rejected because the group already holds the branches.

## R2: Line text and caps

Decision: each line is `routeText({ guards, default, always: false }, 'rejects <CODE> if ', 24, 60)`, or `rejects <CODE>` when `routeText` returns blank (default route only).
Rationale: FR-003 and FR-008 reuse #63's rule, including ` · ` and `default` last; `routeText` keeps the prefix whole and keeps at least one guard, so the code, `default` and one guard always show.
Alternatives considered: a second helper with its own cut logic, rejected as duplicate code for the same rule.

## R3: The routeText cut mark

Decision: `routeText` remembers how many guards it started with and writes ` · …` only when it dropped one; otherwise it returns the uncut text even past the cap.
Rationale: measured on 2026-12-16, one guard with a long prefix gives `rejects VERY_LONG_CODE_NAME_HERE_X if count(username-claimed)… · …` today.
With today's prefixes the over-cap branch needs at least two guards (one guard is at most `if ` + 30 + ` · default` = 43 on a box and 24 + 10 = 34 on an arrow), so every existing call drops a guard before it writes the mark and no event condition or arrow label changes; the unchanged goldens and the #63 tests confirm it.
Alternatives considered: leave `routeText` and post-process refusal lines, rejected because the owner asked for the fix where the bug lives.

## R4: The board field

Decision: command boxes gain `refusals` only when the list is non-empty, added after `notes` in the node object; `commandNotes` no longer takes or writes rejects.
Rationale: FR-001 and FR-011; a node object without the key serialises exactly as today, so the 9 goldens with no refusing model stay byte-identical.
Repeat boxes are built by `repeatFields`, which copies only kind, label, look and repeat marks, so refusals never spread onto them; `pruneBoard` keeps original nodes as they are.
Alternatives considered: keep the lines in `notes` and filter them for exports, rejected by the review (refusals in a separate field, never in `sub`).

## R5: SVG layout

Decision: `noteLines(n)` emits the `notes` lines that start with `translates from ` or `checks ` (with today's checks wrapping), then `n.refusals`, then the remaining notes.
Rationale: keeps the refusals where today's `rejects` line sits; geometry already sizes columns, note heights and label obstacles from `noteLines`, so nothing else in geometry changes.
Columns of refusing commands may widen, since a line can now reach 60 characters or more where today's note stopped at 48 (`rejects ` plus 40); that is the intended cost of showing the guards.
Alternatives considered: store an insertion index on the node, rejected as an extra board field for a fixed order.

## R6: Mermaid and DOT

Decision: `boardToGraph` copies `refusals` onto command graph nodes when present; `toMermaid` writes each as `<br/>` plus `ql(line)` after the sub-label's closing `</i>`, and `toDot` writes each as `\n` plus `esc(line)` after the sub-label.
Rationale: FR-004 order (label, sub, refusals) and escaping match the sub-label; a node without refusals produces today's bytes, and system diagrams never carry the field.
Raw `<`, `>` and `&` stay a known gap shared with every Mermaid label (#146).

## R7: Docs site boards

Decision: the refusing boards in `docs/LANGUAGE.md` and `docs/CONSISTENCY.md` are drawn when the site is built, so `node scripts/build-site.js` updates them with no hand edit.
