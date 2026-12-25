import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CDN_HIT, DEFAULT_LOAD, GATEWAY_CAPACITY, INSTANCE_RPS, READ_NODE_RPS } from "@/lib/archline";
import { C, Code, H2, List, Note, P } from "@/components/docs/DocBlocks";
import { Figure } from "@/components/docs/Figure";
import { SYSTEMS } from "@/components/site/systems";

const n = (x: number) => x.toLocaleString("en-US");

// Each section is a revision of the same drawing, made by the lines it shows.
const REVISIONS: { rev: string; title: string; lines: string[]; where: ReactNode; effects: ReactNode[] }[] = [
  {
    rev: "A",
    title: "Handle more traffic",
    lines: [`default (${DEFAULT_LOAD})`, "C: reserveSeat (500 rps)", "Q: SeatMap (2k rps)"],
    where: <>In the <strong>Load</strong> tab, type a load next to each command and read model.</>,
    effects: [
      <>An instance is assumed to handle {n(INSTANCE_RPS)} requests a second, a gateway {n(GATEWAY_CAPACITY)}. More than one gets a load balancer in front.</>,
      <>With microservices, each service is sized for its own commands. A monolith's API is sized for everything.</>,
      <>Operations without a load of their own use the <C>default</C> line.</>,
      <>Services with a fixed count keep it, and functions scale on their own.</>,
    ],
  },
  {
    rev: "B",
    title: "Absorb a rush",
    lines: ["C: reserveSeat (500 rps, burst x10) | PA/EL idempotent(seatId)"],
    where: <>Add <C>burst x10</C> to the load, and choose a consistency that lets the command wait.</>,
    effects: [
      <>Counts get a ceiling: <C>×1–8</C> runs one instance, and up to eight at the peak.</>,
      <><C>PA/EL</C> says the command may finish later, so a queue and a worker take the rush. Without it there is no queue.</>,
      <>A queue can deliver twice, so <C>idempotent</C> names the field that tells repeats apart. Without it you get a warning.</>,
    ],
  },
  {
    rev: "C",
    title: "Keep reads fast",
    lines: ["Q: SeatMap (500 rps) -> <200ms read p95 | PA/EL cache"],
    where: <>Choose a cache for the read model in the <strong>Data</strong> tab, or add <C>cache</C> to its line.</>,
    effects: [
      <>The API asks the cache instead of the read model.</>,
      <>Without a cache, a read model that gets more than {n(READ_NODE_RPS)} requests a second gets replicas, if its reads may lag.</>,
      <>A read that must be the latest (<C>PC/EC</C> or <C>PA/EC</C>) gets neither, since a copy can be behind.</>,
      <>A <C>cdn</C> line answers reads before they arrive, {CDN_HIT * 100}% of them unless you say otherwise.</>,
      <>The response time is written down, not checked against the design yet.</>,
    ],
  },
  {
    rev: "D",
    title: "Survive losing a zone",
    lines: ["zones 2"],
    where: <>Fill in <strong>Zones</strong> at the top of the <strong>Load</strong> tab.</>,
    effects: [
      <>Runs an instance in each zone behind a load balancer, and gives every store a replica.</>,
      <>Read models get a copy too. They could be rebuilt from the events, but reads would be down until that finished.</>,
    ],
  },
  {
    rev: "E",
    title: "Promise availability",
    lines: ["target 99.99%"],
    where: <>Fill in <strong>Availability target</strong> at the top of the <strong>Load</strong> tab.</>,
    effects: [
      <>Adds health checks and failover.</>,
      <>From 99.99%, at least two instances behind a load balancer. From 99.999%, two zones as well.</>,
      <>A fixed count that is too low to keep the promise gets a warning.</>,
    ],
  },
];

export default function LoadsAndPromises() {
  return (
    <>
      <P>
        How much traffic arrives, and what the system promises, are lines in the architecture text. The size of the design
        follows from them: change a line and the diagram is worked out again. Type them in the <strong>Arch</strong> tab, or
        use the tabs, which write the same lines.
      </P>
      <Note>
        Loads belong to commands and read models, so they need an imported model. Zones and the availability target work
        without one.
      </Note>
      <P>
        The drawings below all start from the same small box office, and each adds only the lines shown with it. The pencil
        marks what those lines changed.
      </P>

      {REVISIONS.map(({ rev, title, lines, where, effects }) => (
        <section key={rev} className="mt-20">
          <H2 rev={rev}>{title}</H2>
          <Code>{lines.join("\n")}</Code>
          <P>{where}</P>
          <Figure model={SYSTEMS[0].model} name="box-office" lines={lines} rev={rev}>
            The box office with {lines.length > 1 ? "these lines" : "this line"}.
          </Figure>
          <List>
            {effects.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </List>
        </section>
      ))}

      <P>
        <Link to="/docs/arch-language" className="font-medium text-primary hover:underline">The .arch language</Link> has every
        form these lines can take.
      </P>
    </>
  );
}
