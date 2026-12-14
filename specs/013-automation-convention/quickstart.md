# Quickstart: automation convention

1. Write `x.dsl`: `user -> start(id)` recording `x-happened { id }`, then `x-happened { id } -> w -> go(id)`.
2. Run `node bin/eventline-axi diagram eventmodel x.dsl > core.svg` and open it.
   Expected: a solid arrow from `x-happened` up to the `w` processor in the next column; no implied read model; the legend shows "solid arrow from an event = starts an automation" and no "implied read model".
3. Run `node bin/eventline-axi diagram eventmodel x.dsl -p eventmodeling > em.svg`, and again with `-p slicerm` and `-p workshop`.
   Expected: the implied read model between the event and `w`, as before this change, and "implied read model" in the legend.
4. Run `node bin/eventline-axi diagram eventmodel x.dsl -p nope` and `node bin/eventline-axi diagrams x.dsl -p nope`.
   Expected: one `error: Unknown profile "nope". ...` line and exit code 1 for both.
5. Run `node bin/eventline-axi validate x.dsl --profile eventmodeling`.
   Expected: the `automation-reads-event` hint names visible, resumable pending work.
6. In the playground, switch the rule set between Language and Event Modeling.
   Expected: the board redraws without and with the implied read model.
7. Run `node scripts/bench.js` before and after, `npm test`, `node scripts/build-rules-doc.js`, `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and `node scripts/build-site.js`.
