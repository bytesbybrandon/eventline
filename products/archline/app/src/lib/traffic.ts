// How many dots travel a line when a drawing shows its traffic. The landing page and the app count them the same way.
import type { ArchNode, Metrics, View } from "@/lib/archline";

export interface Traffic {
  /** 0 to 4: how busy the design is. */
  level: number;
  /** Whether it has to absorb bursts. */
  rush: boolean;
}

const LEVELS = [300, 800, 2500, 7000];

export function trafficOf(view: View, stats: Metrics): Traffic {
  // Without loads, a design is as quiet as it gets.
  const load = view.sized ? view.operations.filter((o) => o.kind !== "S").reduce((sum, o) => sum + o.scale.rps + o.scale.concurrent, 0) : 0;
  return { level: LEVELS.filter((l) => load >= l).length, rush: stats.burst !== null };
}

/** What a node counts as: its role, or its kind when it has none. */
export const partOf = (n: ArchNode) => n.role ?? n.kind;

/** More dots for more load, crowding in front of a queue during a rush and steady behind it. */
export function dotsBetween(from: string, to: string, pull: boolean | undefined, { level, rush }: Traffic) {
  if (to === "dead-letter") return 0; // only what keeps failing goes there
  if (from === "queue" || from === "burst-worker" || pull) return 1;
  const entry = ["actor", "client", "cdn", "lb"].includes(from) || to === "queue";
  return entry ? (level + 1) * (rush ? 2 : 1) : 1 + Math.floor(level / 2);
}
