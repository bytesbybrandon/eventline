# Quickstart: Name both files and lines for repeated workers, events and flows in a folder model

From `products/eventline`, make a folder with `a.dsl` and `b.dsl` for each case:

1. `worker mailer` in both files: `node bin/eventline-axi validate <folder>` prints `b.dsl: worker mailer is declared twice (first in a.dsl on line 1); a worker is declared once across the model (line 3)`.
2. `event order-placed { id }` in both: the same form for the event.
3. `flow buy { place }` in both, after a command `place` in `a.dsl`: the same form for the flow, ending `a flow name is unique across the model (line 3)`.
4. A command `charge` in `a.dsl` and `policy charge = ...` in `b.dsl`: `b.dsl: Policy "charge" has the same name as a command in a.dsl on line 3; give the policy another name (line 3)`.
5. The same texts in one file give the same messages as on main.
6. `npm test` from the repository root passes, and `node scripts/build-site.js` leaves `site/eventline.js` under 62,500 bytes gzip.
