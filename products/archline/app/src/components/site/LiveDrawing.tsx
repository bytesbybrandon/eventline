import type { ArchEdge, View } from "@/lib/archline";
import { dotsBetween, type Traffic } from "@/lib/traffic";
import { Drawing } from "./Drawing";
import { REVISIONS, loadText, type DemandKey, type Demands, type Part } from "./design";
import type { System } from "./systems";

interface Props {
  system: System;
  view: View;
  parts: Part[];
  demands: Demands;
  /** How busy the design is. */
  traffic: Traffic;
  moving: boolean;
  /** The demand changed last; what it added gets a revision cloud. */
  latest: DemandKey | null;
}

export function LiveDrawing({ system, view, parts, demands, traffic, moving, latest }: Props) {
  const dotsOn = (from: string, to: string, e: ArchEdge) => dotsBetween(from, to, e.pull, traffic);

  return (
    <Drawing
      label={`The ${system.noun} at ${loadText(demands)} requests a second: ${parts.map((p) => p.label).join(", ")}.`}
      parts={parts.map((p) => ({ ...p, rev: p.addedBy && REVISIONS[p.addedBy], clouded: p.addedBy !== null && p.addedBy === latest }))}
      edges={view.edges}
      dotsOn={dotsOn}
      moving={moving}
      crowdedAt={demands.rush ? 6 : undefined}
      testId="live-drawing"
    />
  );
}
