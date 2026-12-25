import { Link } from "react-router-dom";
import {
  CACHE_ENGINES,
  CONSISTENCIES,
  DEFAULT_LOAD,
  MAX_REPLICAS,
  MAX_ZONES,
  MODES,
  PERSISTENCES,
  RELAYS,
  STORE_KINDS,
  TENANCIES,
  WORKFLOW_STYLES,
  CDN_HIT,
  TOPOLOGIES,
} from "@/lib/archline";
import { C, Code, H2, H3, List, Note, P, Table } from "@/components/docs/DocBlocks";

const list = (xs: readonly string[]) => xs.map((x, i) => (
  <span key={x}>
    {i > 0 && ", "}
    <C>{x}</C>
  </span>
));

export default function ArchLanguage() {
  return (
    <>
      <P>
        The architecture text holds every decision about how the system runs. The eventline model stays the source of what
        the system does; the text says how. The header toggles and the Load, Services and Data tabs write to it, and you can
        edit it in the <strong>Arch</strong> tab and press <strong>Apply</strong> (Ctrl+Enter).
      </P>
      <Note>
        Text with an error isn't applied, so the design never holds text it can't read. Warnings don't stop it: they are
        findings about the design. See <Link to="/docs/rules" className="font-medium underline">Rules and findings</Link>.
      </Note>

      <H2>Structure</H2>
      <Code title="twitter.arch">{`arch 1
uses style, deploy, data, ops, flow

style eda state microservices

group Social { services: UserFollows, UserTimeline }
scale TweetFeed fixed 3
primary TweetFeed { kind: relational; relay: cdc }
cache UserTimeline redis ttl 5m

default (${DEFAULT_LOAD})
C: postTweet (2k rps, burst x3) -> <100ms ack p99 | PA/EL idempotent(tweetId)
Q: UserTimeline (50k rps) -> <200ms read p95 | PA/EL cache`}</Code>
      <List>
        <li><C>arch 1</C> is the version of the language.</li>
        <li><C>uses</C> lists the modules the text uses. A statement from a module that isn't listed is an error. The app adds modules here when it needs them.</li>
        <li>Each statement is one line. Settings go in a block: <C>{"{ key: value; key: value }"}</C>.</li>
        <li>Names that aren't plain words go in quotes: <C>"Order History"</C>. Names match the model without regard to case.</li>
        <li>A line naming something the model doesn't have is kept, with a warning, and takes effect if the model gains it.</li>
      </List>

      <H3>Naming by id</H3>
      <Code>{`readmodel UserProfile(userId) = [user-created(userId)] => { name } @id(user-profile)

cdn #user-profile ttl 60s`}</Code>
      <P>
        When the model gives an element an id with <C>@id(...)</C>, the text can name it as <C>#id</C> anywhere it takes a
        command, read model, service, worker or event. A line written that way keeps working when the element is renamed in
        eventline. The tabs write <C>#id</C> for elements that have one. A service takes the id of the context, boundary or
        service it stands for.
      </P>

      <H2>style</H2>
      <Code>{`style eda event-sourced monolith`}</Code>
      <P>
        One line, setting any of the three axes in any order. An axis left out keeps its default (eda, event-sourced, monolith).
      </P>
      <List>
        <li>Communication: {list(MODES)}</li>
        <li>Persistence: {list(PERSISTENCES)}</li>
        <li>Topology: {list(TOPOLOGIES)}</li>
      </List>

      <H2>group and unit</H2>
      <Code>{`group Social { services: UserFollows, UserTimeline }
unit Social { services: UserFollows, UserTimeline }`}</Code>
      <P>
        Microservices only. <C>group</C> keeps the services separate but puts them on one store. <C>unit</C> deploys them as
        one service with one store. A grouping whose services the model no longer has does nothing until they return.
      </P>

      <H2>scale</H2>
      <Code>{`scale TweetFeed fixed 3`}</Code>
      <P>
        A fixed instance count for a service or unit, instead of following its load. Ignored, with a warning, for anything that
        runs on functions.
      </P>

      <H2>target and zones</H2>
      <Code>{`target 99.99%
zones 3`}</Code>
      <P>
        What the whole system promises, also set at the top of the <strong>Load</strong> tab. Both work without an imported
        model. Instance counts never go below what they ask for, except a fixed <C>scale</C> count, which gets a warning.
      </P>
      <List>
        <li>
          <C>target</C> is the availability to aim for and adds health checks. From 99.99% everything runs at least twice
          behind a load balancer. From 99.999% it also runs in two zones, unless <C>zones</C> says more.
        </li>
        <li>
          <C>zones</C> takes 2 to {MAX_ZONES}. It runs an instance in each zone behind a load balancer, and gives every store
          a replica unless it already has one.
        </li>
      </List>

      <H2>run</H2>
      <Code>{`run TweetFeed on containers
run notification-worker on functions { max: 100 }`}</Code>
      <P>
        What a service, unit or worker runs on: <C>containers</C> or <C>functions</C>. <C>API</C> names a monolith's API.
        Serverless runs everything on functions unless a line says otherwise; the other topologies run on containers.{" "}
        <C>max</C> caps how many copies of a function run at once.
      </P>

      <H2>store</H2>
      <Code>{`store Feeds { readmodels: UserTimeline, UserProfile; kind: key-value; shard: userId; replicas: 2 }`}</Code>
      <P>A store for read models. Each read model lives in at most one store.</P>

      <H2>primary</H2>
      <Code>{`primary { kind: relational; relay: polling }
primary TweetFeed { kind: document; shard: tweetId; replicas: 2 }`}</Code>
      <P>
        Settings of a store that services write to. Leave the name out for a monolith's one store; otherwise name the service,
        group or unit. A service inside a group or unit uses that grouping's store, so name the grouping.
      </P>

      <H3>Store settings</H3>
      <Table
        head={["Key", "Values", "On"]}
        rows={[
          [<C key="k">kind</C>, list(STORE_KINDS), "store, primary"],
          [<C key="s">shard</C>, <>a field name, or <C>none</C> to turn off the model's @arch.shard</>, "store, primary"],
          [<C key="r">replicas</C>, `0 to ${MAX_REPLICAS}`, "store, primary"],
          [<C key="rm">readmodels</C>, "read model names", "store"],
          [<C key="re">relay</C>, <>{list(RELAYS)}; left open without it</>, "primary"],
        ]}
      />
      <P>
        <C>relay</C> chooses how the outbox relay reads its store: <C>polling</C> queries the outbox table, <C>cdc</C> tails the
        transaction log. Only event-driven, state-stored designs have relays.
      </P>

      <H2>cache</H2>
      <Code>{`cache UserTimeline redis ttl 5m
cache UserProfile none`}</Code>
      <P>
        The cache of a read model: {list(CACHE_ENGINES)} or <C>none</C>, with an optional time to live (<C>60s</C>, <C>5m</C>,{" "}
        <C>24h</C>, <C>7d</C>). It wins over the model's annotation.
      </P>

      <H2>Annotations in the eventline model</H2>
      <Code>{`boundary UserTimeline(userId) @arch.shard(userId)
readmodel UserTimeline(userId) = [tweet-posted(userId)] => { tweets } @arch.cache(redis, ttl=5m)`}</Code>
      <P>
        Shard keys and caches can also be written next to the element in the eventline model. eventline keeps annotations
        under <C>@arch.</C> for archline and doesn't check them. When the <C>.arch</C> text says something else about the same
        store or cache, the text wins.
      </P>
      <Table
        head={["Annotation", "On", "Means"]}
        rows={[
          [<C key="s">@arch.shard(field)</C>, "boundary", <>The shard key of the store its service writes to. The field is one of the boundary&apos;s parameters.</>],
          [<C key="c">@arch.cache</C>, "read model", <>A read cache. Name an engine, <C>@arch.cache(redis)</C>, and add <C>ttl=5m</C> for a time to live. The engines are redis, memcache and bergcache.</>],
        ]}
      />
      <P>Any other <C>@arch.</C> annotation, or one in the wrong place, stops the import with the line it&apos;s on.</P>

      <H2>cdn</H2>
      <Code>{`cdn UserProfile ttl 60s
cdn TweetDetails ttl 5m hit 95%`}</Code>
      <P>
        Answers a read model's queries from a CDN in front of the entry point, so only misses reach the design. Everything
        behind it is sized for those misses. <C>hit</C> is the share of requests it answers, {CDN_HIT * 100}% unless you say
        otherwise. A query that must return the latest data gets no CDN.
      </P>

      <H2>tenancy</H2>
      <Code>{`tenancy shared by tenantId
tenancy hybrid by tenantId { dedicated: Acme, Globex }`}</Code>
      <P>How the data of separate customers is kept apart, and the field that names the customer: {list(TENANCIES)}.</P>
      <List>
        <li><C>shared</C> puts every tenant in the same stores. A store with no shard key of its own is sharded by the tenant field.</li>
        <li><C>per-tenant</C> gives each tenant a copy of every store, and adds a catalog that says which store holds a tenant.</li>
        <li><C>hybrid</C> shares stores, except for the tenants you name. Their stores get the same replicas as the shared ones.</li>
      </List>

      <H2>Operations: C, Q and S</H2>
      <Code>{`C: postTweet (2k rps, burst x3) -> <100ms ack p99 | PA/EL idempotent(tweetId)
Q: UserTimeline (50k rps) -> <200ms read p95 | PA/EL cache
S: UserTimeline (10k msg/s) | PA/EL ephemeral
default (${DEFAULT_LOAD}) -> <100ms p99`}</Code>
      <P>
        The load of a command (<C>C</C>), a read model (<C>Q</C>) or a stream to clients (<C>S</C>). Once any operation has a
        load, the design is sized from these lines. Operations without a line use <C>default</C>.
      </P>
      <P>
        <C>default</C> can also hold a response time for every command and read model without its own. Leave the load empty,{" "}
        <C>{"default () -> <100ms p99"}</C>, to set only that; it doesn't change any sizes.
      </P>
      <Table
        head={["Part", "Written as", "Notes"]}
        rows={[
          ["Load", <C key="l">(2k rps, burst x3)</C>, <>rps, rpm, per min or concurrent; streams use msg/s. Write <C>(?)</C> while undecided.</>],
          ["Response time", <C key="r">{"-> <100ms ack p99"}</C>, <>Commands are measured at <C>ack</C> or <C>commit</C>, reads at <C>read</C>. <C>{"<?ms"}</C> while undecided.</>],
          ["Consistency", <C key="c">| PA/EL</C>, <>{list(CONSISTENCIES)}: what it chooses during a partition, then in normal operation.</>],
          ["Options", <C key="o">idempotent(tweetId)</C>, <>Commands: <C>idempotent(field)</C>. Read models: <C>cache</C>. Both: the failure options below. Streams: <C>ephemeral</C>, <C>drop-on-backpressure</C>.</>],
        ]}
      />

      <H3>When an operation fails</H3>
      <Code>{`Q: UserTimeline (50k rps) -> <200ms read p95 | PA/EL timeout(150ms) degrades("the last cached timeline")
C: postTweet (2k rps) timeout(1s) fail-closed limit(10 rps per userId)`}</Code>
      <Table
        head={["Option", "Means", "In the diagram"]}
        rows={[
          [<C key="t">timeout(150ms)</C>, "Waiting longer counts as failing.", "The call is marked with its timeout."],
          [<C key="c">fail-closed</C>, "Refuse. Right when a wrong answer costs more than none.", "A circuit breaker on the call."],
          [<C key="o">fail-open</C>, "Carry on without the answer.", "A circuit breaker on the call."],
          [<C key="d">{'degrades("...")'}</C>, "Give a lesser answer, in your words.", "A circuit breaker on the call."],
          [<C key="l">limit(10 rps per userId)</C>, <>Refuse requests above this rate. Leave out <C>per</C> to limit everyone together.</>, "Shared counters beside the entry point."],
        ]}
      />

      <H2>dead-letter</H2>
      <Code>{`dead-letter after 5`}</Code>
      <P>
        Where workers put a message that failed this many times, so it can't block the ones behind it. It covers everything
        that takes messages from a queue, a bus or an event store, except read models: one that skipped an event would stay wrong.
      </P>

      <H2>workflow and undo</H2>
      <Code>{`workflow placeOrder orchestrated
undo reserveStock with releaseStock
undo placeOrder none`}</Code>
      <P>
        A workflow is found, not declared: an event of one service makes a policy send a command to a service with another
        store. <C>workflow</C> names the command that starts it and how it runs: {list(WORKFLOW_STYLES)}. Orchestrated adds a
        component that listens for the events and sends the commands.
      </P>
      <P>
        No transaction covers several stores, so <C>undo</C> names the command that takes a step back when a later one fails.
        Both commands come from the model. Write <C>none</C> for a step that should stand. A monolith has no workflows.
      </P>
    </>
  );
}
