import { Link } from "react-router-dom";
import { EVENTLINE_DOCS } from "@/components/site/SiteHeader";
import { C, Code, H2, List, Note, P, Steps } from "@/components/docs/DocBlocks";
import { Figure } from "@/components/docs/Figure";

const ORDER = `actor Customer

customer -> placeOrder(orderId)
  --[default]--> [order-placed { orderId }]

readmodel OrderStatus(orderId) = [order-placed(orderId)] => { orderId } @arch.cache(redis, ttl=5m)`;

const TRAFFIC = ["default (20 rps)", "Q: OrderStatus (800 rps)"];

export default function GettingStarted() {
  return (
    <>
      <P>
        archline starts from an event model, the commands, events and read models your system has, and turns it into an
        architecture. You then say how much it has to handle and make decisions, and the diagram follows. This page takes you
        from an empty workspace to a design you can share in about five minutes.
      </P>
      <Note>
        archline is an early preview. It runs in your browser and saves there; nothing is sent to a server. Names and
        statements may still change.
      </Note>

      <H2>Open the workspace</H2>
      <P>
        Go to <Link to="/app" className="font-medium text-primary hover:underline">/app</Link>. The diagram fills the middle.
        The left drawer holds five tabs: Import model, Arch, Load, Services and Data. The right drawer holds Trace, Timeline
        and Metrics. The header toggles the style, and holds undo, redo, share and the document menu.
      </P>
      <P>
        Without a model you see the baseline: a client, an API and its store, drawn in the default style (event-driven,
        event-sourced, monolith).
      </P>

      <H2>Import a model</H2>
      <Steps>
        <li>Open the <strong>Import model</strong> tab.</li>
        <li>Pick a <strong>Bundled example</strong> (twitter-pure, rate-limiter or payment-webhook) and press <strong>Load</strong>, or paste your own model, or use <strong>Open .dsl</strong>.</li>
        <li>Press <strong>Import model</strong>. The diagram now shows your actors, commands, read models and workers.</li>
      </Steps>
      <P>
        Models are written in <a href={EVENTLINE_DOCS} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">eventline</a>.
        A minimal one:
      </P>
      <Code title="order.dsl">{ORDER}</Code>
      <Figure model={ORDER} name="order">
        What archline draws from <span className="font-mono text-[0.9em]">order.dsl</span>, before any load.
      </Figure>
      <P>Some parts of the model shape the design:</P>
      <List>
        <li>Contexts, or else boundaries, become services when the topology is microservices or serverless.</li>
        <li><C>@arch.shard(field)</C> on a boundary becomes the shard key of its service's store.</li>
        <li><C>@arch.cache</C> on a read model puts a cache in front of it, as <C>@arch.cache(redis, ttl=5m)</C> does above.</li>
      </List>
      <P>
        When the model changes, paste the new version and press <strong>Update model</strong>. Positions and your choices in
        the Load, Services and Data tabs are kept. <strong>Import as new</strong> clears them.
      </P>

      <H2>Choose a style</H2>
      <P>The three toggles in the header set the style. Each axis is independent.</P>
      <List>
        <li><strong>Communication:</strong> event-driven (components react to events) or request-response (components call each other).</li>
        <li><strong>Persistence:</strong> event-sourced (an append-only log of events) or state-stored (current state; events, if any, travel on a bus through an outbox).</li>
        <li><strong>Topology:</strong> monolith (one API), microservices (a gateway and one service per context or boundary), or serverless (microservices that run as functions, one per command).</li>
      </List>

      <H2>Say what it has to handle</H2>
      <Steps>
        <li>Open the <strong>Load</strong> tab.</li>
        <li>Next to a command or read model, type how much traffic it gets, such as <C>800 rps</C>, and press Enter.</li>
        <li>At the top of the tab, fill in what the whole system promises, such as an availability target.</li>
      </Steps>
      <P>
        Nodes a change added are highlighted, and the <strong>Timeline</strong> tab on the right lists it with every other
        change. Select any entry later to highlight it again. See <Link to="/docs/loads" className="font-medium text-primary hover:underline">Loads and promises</Link> for what each one adds.
      </P>
      <Figure model={ORDER} name="order" lines={TRAFFIC} rev="A">
        The same model once <strong>OrderStatus</strong> gets 800 requests a second. What that changed is marked in pencil.
      </Figure>

      <H2>Make decisions</H2>
      <P>
        The Services and Data tabs are where you decide the rest: which services share a store or deploy together, what runs
        on functions, which store holds a read model, and how an outbox relay reads its store. Every decision, loads
        included, is written to the architecture text in the <strong>Arch</strong> tab, where you can also edit
        it directly. Findings appear under the text when a choice needs something else. See{" "}
        <Link to="/docs/arch-language" className="font-medium text-primary hover:underline">The .arch language</Link> and{" "}
        <Link to="/docs/rules" className="font-medium text-primary hover:underline">Rules and findings</Link>.
      </P>

      <H2>Save, share and present</H2>
      <List>
        <li><strong>Saved automatically</strong> in this browser. Undo and redo with Ctrl+Z and Ctrl+Shift+Z.</li>
        <li><strong>Share link</strong> copies a URL that carries the whole design, model included. The timeline comes along when there is room. Very large designs may not fit; export them instead.</li>
        <li><strong>Export JSON</strong> and <strong>Import JSON…</strong> in the document menu (⋯) move a design between browsers.</li>
        <li><strong>Focus mode</strong> hides the panels for presenting. Press Esc to leave it.</li>
      </List>
    </>
  );
}
