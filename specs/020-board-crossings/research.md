# Research: board crossings

## R1: Route, not place

Decision: route arrows in the gaps between columns and the channels between rows and lanes; keep `buildBoard` placement (owner, Q1).
Rationale: boxes never sit in gaps or channels, so a route made only of runs there can only meet a box at its ends; placement alone cannot clear an event's arrow to a box three columns on (spec, Measurement).
Alternatives: moving boxes (cannot reach zero, changes goldens); a general shortest-path router over a visibility graph (clears more odd cases but is harder to bound for P0 and to test by shape).

## R2: Fixed route shapes

Decision: five shapes (FR-003): later column through one channel; straight same-row neighbour; same-column straight vertical; same-column return shape; the unchanged `tree`.
Rationale: after #106 no arrow runs backward, so every arrow's target is in the same or a later column, and these shapes cover every case; each shape has at most five runs, so a reader can follow it and a test can name it.
Alternatives: always routing through a channel, even for neighbours (a U-turn where a straight line reads better).

## R3: Index space first, pixels last

Decision: route and assign tracks on the index grid, then compute pixels once.
Rationale: how wide a gap must be depends on how many tracks use it, which depends only on routes in index terms; computing pixels last avoids a layout loop. Brackets are index ranges of columns and slots, so the bracket rule (FR-001) is checked before any pixel exists.
Alternatives: route in pixels and re-layout until stable (iterative, slower, harder to reason about).

## R4: Bracket rule

Decision: an arrow crosses a bracket's outline once when exactly one end's centre lies inside it, else not at all; a box inside a bracket's span counts as inside whether or not it is a member.
Rationale: a bracket spans its members' columns and slots, so it can hold non-members; "member" would demand impossible routes into a non-member inside.
Finding: on main, 16 arrows cross a bracket more often than this allows and 37 run through a bracket label.
Expectation, not yet checked: with channel routes, the channel beside the target's row is inside a bracket when the target's slot is, so the first-choice channel usually keeps the rule, and the fallback handles the rest.
The first build task is a spike that routes every named model and counts bracket violations, so this is confirmed or the rule is brought back to the owner before the rest is built.

## R5: Label width

Decision: for sans, 0.7 em a capital or digit and 0.6 em any other character; `renderBoard`'s 7.3 px at 12 px for monospace; plus 1.5 px all round for the 3 px halo (FR-002).
Measured in Chromium with canvas `measureText` at 10 px: `system-ui`, which resolves to DejaVu Sans on the test machine, averages 6.7 px a capital, 6.4 a digit, 5.6 a lower-case letter and 5.0 a symbol; Arial (Liberation Sans) 6.8, 5.6, 4.9 and 3.8.
Roboto, Segoe UI and Verdana are not installed there and fall back to one font, so they are not separate measurements.
Notes are obstacles now and some are mostly capitals (`rejects AMOUNT_INVALID`, 126 px measured), so capitals get their own width rather than the lower-case average.
Alternatives: a per-character width table (more exact, ties the library to one font); switching labels to monospace (exact, but changes the board's look).

## R6: Label placement

Decision: above the arrow's channel run, baseline 6 px above the line, starting 6 px from the run's left end, sliding right in 4 px steps to the first free place, else growing the first column the run passes over; beside the vertical run for arrows that have no horizontal run (FR-002).
Rationale: a column's span holds no vertical runs from other arrows except same-column verticals at its left 24 px, so a label starting past them over a column is free unless another label or a note is there, and growing that column always makes room.
Alternatives: labels at the arrow's start beside the source (crowds boxes with several arrows); labels in notes (owner chose against).

## R7: Tracks and points

Decision: 8 px between tracks, 12 px from edges, 18 px above a labelled channel track; entry and exit points 8 px apart around a side's middle; a box's exits on one side may share their stub to the first bend (owner, Q5).
Rationale: 8 px keeps parallel dashed and dotted lines distinguishable at 1.4 px stroke; 12 px keeps a line visibly off a box or bracket; the 40 px box side fits four points within its middle 24 px plus margins, and five or more use 6 px.

## R8: The tree line and notes

Decision: the notes under a box with a `tree` line start 20 px in, right of the line at 12 px (FR-011).
Finding: 96 of the 101 arrow-through-note hits on main are `tree` lines through their own command's notes; moving the notes costs at most 20 px of column width where a note sets it.
Alternatives: moving the tree line to the box's left edge (meets the notes' first character and the bracket pad).
