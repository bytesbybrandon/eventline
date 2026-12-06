# specflow run: fit-height-mode

- Process: sdd
- Request: Add a fit-height mode beside fit-width. GitHub issue 75: https://github.com/bytesbybrandon/eventline/issues/75. The current Fit button scales the diagram to the board width, which leaves tall models clipped or smaller than they could be. Add a fit-height mode that scales the diagram to the board height. Keep fit width available, and consider relabeling the two buttons &quot;Fit width&quot; and &quot;Fit height&quot; so the difference is clear. The zoom badge should name the active fit mode and its percentage. Keep fit width, fit height and manual zoom mutually exclusive, and recompute both fit modes on resize. Decide in the spec whether a third contain mode that fits both axes is worth adding, and which keyboard shortcut each mode gets.
- Feature directory: specs/003-fit-height-mode
- Convergence rounds: 0
