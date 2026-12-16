# specflow run: event-command-edges

- Process: sdd
- Request: Draw event to command edges for on [...] reads

A command&#x27;s &#x60;on [...]&#x60; events are what it decides from, but the event model board does not draw them.
Today they only appear as a &#x60;checks ...&#x60; note under the command, because docs/ARCHITECTURE.md says &quot;No edge runs from an event into a command&quot;.
That rule came from classic Event Modeling, where a decision reads a state view.
Since #82 and #89 teach deciding from events in &#x60;on [...]&#x60;, the board should draw what the model states.

Draw an edge from each event a command reads in &#x60;on [...]&#x60; to the command, in its own style (&quot;decides from&quot;), distinct from the dashed read model read.

Decide in the spec:
- the edge style and its legend entry
- whether the &#x60;checks ...&#x60; note stays, shortens or goes
- how a &#x60;*&#x60; fact, an aliased fact and a windowed fact are labelled
- what happens when the event is drawn to the right of the command (it is recorded later)
- how the other diagrams (dataflow, containers) and the Mermaid and DOT outputs show it

Accept when the board draws these edges, docs/ARCHITECTURE.md states the new rule, and the guarantee goldens are regenerated on purpose.
- Feature directory: specs/010-event-command-edges
- Convergence rounds: 0
