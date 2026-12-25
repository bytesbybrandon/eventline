import { KIND_LABELS, type NodeKind } from "@/lib/archline";
import { C, H2, List, P, Table } from "@/components/docs/DocBlocks";
import { Figure } from "@/components/docs/Figure";
import { CALM, linesFor } from "@/components/site/design";
import { SYSTEMS } from "@/components/site/systems";

const RUSH = linesFor(SYSTEMS[0], { ...CALM, rush: true }).map((l) => l.text);

const KIND_NOTES: Record<NodeKind, string> = {
  client: "Who sends requests: the model's actors, or a stand-in Client before a model is imported.",
  cdn: "Answers cached queries near the user, so only misses reach the design.",
  lb: "Spreads requests across copies of the entry tier. Added when traffic needs more than one.",
  gateway: "The entry of microservices and serverless; routes each command to its service or function.",
  service: "Code that handles commands: the API of a monolith, or one service per context or boundary.",
  worker: "Runs a policy from the model, drains a burst queue, or orchestrates a workflow.",
  function: "A command or worker that runs as a function.",
  cache: "A copy in front of a store or read model.",
  "read-model": "A view built from events, answering queries.",
  queue: "Buffers writes during bursts, or holds the messages that kept failing.",
  "event-store": "An append-only log of events.",
  "event-bus": "Carries events between components in event-driven, state-stored designs.",
  relay: "Reads a store's outbox and publishes to the bus.",
  database: "A store of current state, a replica, a store for read models, or the catalog of which store holds a tenant.",
  ops: "Operational capabilities, such as health checks.",
};

function EdgeSample({ pull }: { pull?: boolean }) {
  return (
    <svg width="56" height="12" aria-hidden="true" className="inline-block align-middle">
      <path d="M2 6H50" stroke="var(--al-edge)" strokeWidth="1.5" strokeDasharray={pull ? "5 4" : undefined} />
      <path d="M48 2L54 6L48 10z" fill="var(--al-edge)" />
    </svg>
  );
}

export default function ReadingTheDiagram() {
  return (
    <>
      <P>
        Every node has a kind, every arrow points the way data moves, and every node can tell you which parts of the model it
        stands for.
      </P>

      <H2>Nodes</H2>
      <P>The colored stripe on a node and the line under its name give its kind.</P>
      <Table
        head={["Kind", "What it is"]}
        rows={(Object.keys(KIND_LABELS) as NodeKind[]).map((k) => [
          <span key={k} className="flex items-center gap-2 whitespace-nowrap">
            <span className={`al-kind-${k} h-4 w-1.5 rounded-full bg-current`} aria-hidden="true" />
            {KIND_LABELS[k]}
          </span>,
          KIND_NOTES[k],
        ])}
      />
      <P>
        A count on a label, such as <C>TweetFeed Service ×3</C> or <C>TweetFeed DB Replica ×2</C>, is how many copies it runs.
        Every tier is one box, the API and the replicas included. <C>×2–6</C> means it runs two and bursts up to six.
      </P>

      <H2>Edges</H2>
      <P>An arrow always points from where the data is to where it goes. The line says who starts the transfer.</P>
      <List>
        <li><EdgeSample /> <strong>Solid:</strong> pushed by the sender. An API writing to its store, a gateway routing a command.</li>
        <li><EdgeSample pull /> <strong>Dashed:</strong> pulled by the receiver. A relay reading an outbox, a worker taking from a queue, a read model projecting events.</li>
      </List>
      <P>The label names what travels: a command, an event, or an action such as <C>query</C> or <C>replicate</C>.</P>
      <Figure model={SYSTEMS[0].model} name="box-office" lines={RUSH} flow>
        A box office during a rush. Every line runs the way the data moves. The workers and the seat map pull, so the lines
        that reach them are dashed.
      </Figure>

      <P>
        <strong>Animate</strong>, below the diagram, sends dots along the lines. There are more of them when the design has more
        traffic, and they crowd in front of a queue when it has to absorb bursts. They show the design’s total traffic, not a
        measurement of each line. The switch starts off if your system asks for reduced motion, and your choice is
        remembered in this browser.
      </P>

      <P>
        A label ending in <C>breaker</C> or <C>timeout</C> marks a call with failure handling. Select either end and the{" "}
        <strong>Trace</strong> tab says what happens when it fails.
      </P>

      <H2>Trace</H2>
      <P>
        Select a node and the <strong>Trace</strong> tab shows what it pushes to and pulls from, and the names from the model it
        stands for. Select one of those names, or one in the bar above the diagram, to highlight every node that carries it.
      </P>

      <H2>Workflows</H2>
      <P>
        When one service's event makes a policy send a command to another service, the <strong>Services</strong> tab lists the
        chain as a workflow. <strong>Highlight</strong> shows every node it runs through.
      </P>

      <H2>Timeline</H2>
      <P>
        The <strong>Timeline</strong> tab lists every change since the model was imported, newest first: the{" "}
        <C>.arch</C> lines it added or removed, and what that did to the diagram. Moving a node isn't a change to the
        design, so it isn't listed.
      </P>
      <P>
        A change that adds nodes highlights them right away. Select any entry to highlight the nodes it added or changed,
        in green, with a banner above the diagram. Press Esc to clear it.
      </P>
      <P>
        Undo takes the last entry away with the change. The timeline keeps the last 100 changes, and importing a new model
        starts it again.
      </P>

      <H2>Metrics</H2>
      <P>
        The <strong>Metrics</strong> tab sums up the design: target traffic, response time, availability, zones, services,
        database replicas, component count, and whether it has a cache, a queue and burst handling.
      </P>

      <H2>Layout</H2>
      <List>
        <li>Drag nodes to place them. Positions are saved with the design.</li>
        <li>
          When the diagram is larger than the screen, drag an empty spot to move around it. To start from anywhere, even on a
          node, drag with the middle mouse button or hold Space while you drag. Ctrl or ⌘ + scroll zooms.
        </li>
        <li>
          On a touch screen, drag with one finger to pan and pinch to zoom. Double-tap an empty spot to zoom in there, or
          back out to the whole diagram. To move a node, press and hold it, then drag.
        </li>
        <li>
          When part of the diagram is off screen, a <strong>minimap</strong> shows all of it, with a frame around the part you
          can see. Drag the frame, or click anywhere on the map to go there. It stays hidden where there's little room, such as
          on a phone.
        </li>
        <li><strong>Snap</strong> aligns them to the grid.</li>
        <li><strong>Auto-layout</strong> clears manual positions.</li>
      </List>
    </>
  );
}
