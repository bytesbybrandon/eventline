// The example systems a visitor can pick on the landing page. Each brings its eventline model and its words; the
// drawing, the parts and the warnings come from the engine.
import type { NodeKind } from "@/lib/archline";
import boxOffice from "./box-office.dsl?raw";
import liveVote from "./live-vote.dsl?raw";
import payroll from "./payroll.dsl?raw";

export interface ArchLine {
  before: string;
  /** What the value is about, and its two settings: the first one has a catch. */
  about?: string;
  options?: [string, string];
  after?: string;
}

export interface SourcePair {
  code: string;
  part: string;
  kind: NodeKind;
  becomes: string;
}

export interface System {
  id: string;
  name: string;
  /** Its name inside a sentence: "The whole box office". */
  noun: string;
  headline: string;
  /** What has to stay fast, inside "keep … fast". */
  reads: string;
  /** What comes in a rush, inside "absorb 10× …". */
  writes: string;
  /** How its requests are shared out: the command that gets the rush, the read model that has to stay fast, and the rest. */
  traffic: {
    /** `repeatKey` is the parameter that tells a repeated command apart. */
    rush: { command: string; share: number; repeatKey: string };
    read: { readModel: string; share: number };
    rest?: { command: string; share: number };
  };
  model: string;
  arch: ArchLine[];
  source: SourcePair[];
}

export const SYSTEMS: System[] = [
  {
    id: "box-office",
    name: "Box office",
    noun: "box office",
    headline: "Tickets go on sale at noon.",
    reads: "the seat map",
    writes: "the reservations",
    traffic: {
      rush: { command: "reserveSeat", share: 0.2, repeatKey: "seatId" },
      read: { readModel: "SeatMap", share: 0.7 },
      rest: { command: "buyTicket", share: 0.1 },
    },
    model: boxOffice,
    arch: [
      { before: "style eda event-sourced microservices" },
      { before: "run Seats on ", about: "What Seats runs on", options: ["functions", "containers"] },
      { before: "primary Seats { kind: ", about: "The store Seats writes to", options: ["relational", "key-value"], after: " }" },
      {
        before: "C: reserveSeat (2k rps, burst x10) | PA/EL ",
        about: "Telling repeated reservations apart",
        options: ["", "idempotent(seatId)"],
      },
      { before: "Q: SeatMap (50k rps) | ", about: "How current the seat map is", options: ["PC/EC", "PA/EL"] },
    ],
    source: [
      {
        part: "Seats Service",
        kind: "service",
        code: 'boundary Seats(showId)\n  @arch.shard(showId)',
        becomes: "A Seats service with its own store, sharded by showId, once you split the system into services.",
      },
      {
        part: "API Server",
        kind: "gateway",
        code: "fan -> reserveSeat(showId, seatId)\n  in Seats(showId)",
        becomes: "A request the API has to answer, and one you can give its own load and response time.",
      },
      {
        part: "SeatMap",
        kind: "read-model",
        code: "readmodel SeatMap(showId) =\n  [seat-reserved*(showId)]",
        becomes: "A read model fed from the event store, with a cache or a store of its own when reads demand it.",
      },
      {
        part: "ticket-mailer",
        kind: "worker",
        code: "ticket-bought\n  --> ticket-mailer",
        becomes: "A worker that wakes up when a ticket is bought. The arrow is dashed because the worker does the pulling.",
      },
    ],
  },
  {
    id: "payroll",
    name: "Payroll",
    noun: "payroll",
    headline: "Payday lands at midnight.",
    reads: "balances",
    writes: "the payments",
    traffic: {
      rush: { command: "paySalary", share: 0.2, repeatKey: "runId" },
      read: { readModel: "Balance", share: 0.7 },
      rest: { command: "withdraw", share: 0.1 },
    },
    model: payroll,
    arch: [
      { before: "style eda event-sourced microservices" },
      { before: "run Salaries on ", about: "What Salaries runs on", options: ["functions", "containers"] },
      { before: "primary Salaries { kind: ", about: "The store Salaries writes to", options: ["relational", "document"], after: " }" },
      {
        before: "C: paySalary (1k rps, burst x10) | PA/EL ",
        about: "Telling repeated payments apart",
        options: ["", "idempotent(runId)"],
      },
      { before: "Q: Balance (30k rps) | ", about: "How current a balance is", options: ["PC/EC", "PA/EL"] },
    ],
    source: [
      {
        part: "Salaries Service",
        kind: "service",
        code: 'boundary Salaries(staffId)\n  @arch.shard(staffId)',
        becomes: "A Salaries service with its own store, sharded by staffId, once you split the system into services.",
      },
      {
        part: "API Server",
        kind: "gateway",
        code: "employer -> paySalary(runId, staffId)\n  in Salaries(staffId)",
        becomes: "A request the API has to answer, and one you can mark so that a repeat never pays anyone twice.",
      },
      {
        part: "Balance",
        kind: "read-model",
        code: "readmodel Balance(staffId) =\n  [salary-paid*(staffId),\n   payout-requested*(staffId)]",
        becomes: "A read model built from two kinds of event: money coming in and money going out.",
      },
      {
        part: "bank-transfer",
        kind: "worker",
        code: "payout-requested\n  --> bank-transfer",
        becomes: "A worker that wakes up when someone asks for their money. A slow bank never holds up the API.",
      },
    ],
  },
  {
    id: "live-vote",
    name: "Live vote",
    noun: "live vote",
    headline: "Voting closes at nine.",
    reads: "the tally",
    writes: "the votes",
    traffic: {
      rush: { command: "castVote", share: 0.25, repeatKey: "voterId" },
      read: { readModel: "Tally", share: 0.75 },
    },
    model: liveVote,
    arch: [
      { before: "style eda event-sourced microservices" },
      { before: "scale Ballots fixed ", about: "How many instances Ballots runs", options: ["2", "6"] },
      { before: "store Tallies { readmodels: Tally; shard: ", about: "What the tally is sharded by", options: ["region", "pollId"], after: " }" },
      {
        before: "C: castVote (400 rps, burst x10) | PA/EL ",
        about: "Telling repeated votes apart",
        options: ["", "idempotent(voterId)"],
      },
      { before: "Q: Tally (8k rps) | ", about: "How current the tally is", options: ["PC/EC", "PA/EL"] },
    ],
    source: [
      {
        part: "Ballots Service",
        kind: "service",
        code: 'boundary Ballots(voterId)\n  @arch.shard(voterId)',
        becomes: "A Ballots service whose store is sharded by voterId, so one busy poll doesn’t land on one shard.",
      },
      {
        part: "API Server",
        kind: "gateway",
        code: "viewer -> castVote(pollId, voterId,\n    choice) in Ballots(voterId)",
        becomes: "A request the API has to answer, and one that can wait in a queue when everyone votes at once.",
      },
      {
        part: "Event Store",
        kind: "event-store",
        code: "vote-cast { pollId, voterId, choice }",
        becomes: "An event the store keeps. The count can be questioned later, because every vote is still there.",
      },
      {
        part: "Tally",
        kind: "read-model",
        code: "readmodel Tally(pollId) =\n  [vote-cast*(pollId)]",
        becomes: "A read model that keeps the running count, so showing the score never means counting the votes again.",
      },
    ],
  },
];
