import type { ReactNode } from "react";
import { LOADS, REVISIONS, loadText, type DemandKey, type Demands } from "./design";
import { RevTag } from "./RevTag";
import type { System } from "./systems";
import { cn } from "@/lib/utils";

interface Props {
  system: System;
  demands: Demands;
  onChange: (key: DemandKey, next: Demands) => void;
}

/** What the system must survive, as a sentence whose underlined parts are the controls. */
export function DemandSentence({ system, demands, onChange }: Props) {
  const toggle = (key: "rush" | "fast" | "zone", children: ReactNode) => (
    <button
      type="button"
      aria-pressed={demands[key]}
      onClick={() => onChange(key, { ...demands, [key]: !demands[key] })}
      className={cn("al-demand", demands[key] && "is-on")}
    >
      <RevTag letter={REVISIONS[key]} muted={!demands[key]} /> {children}
    </button>
  );

  return (
    <div role="group" aria-label={`What the ${system.noun} must survive`} className="al-sentence">
      It has to take{" "}
      <span className={cn("al-demand is-load whitespace-nowrap", demands.load > 0 && "is-on")}>
        <RevTag letter={REVISIONS.load} muted={demands.load === 0} />{" "}
        <span className="relative inline-block min-w-[4em] text-center font-semibold tabular-nums">
          {loadText(demands)}
          <input
            type="range"
            min={0}
            max={LOADS.length - 1}
            step={1}
            value={demands.load}
            onChange={(e) => onChange("load", { ...demands, load: Number(e.target.value) })}
            aria-label="Requests a second"
            aria-valuetext={`${loadText(demands)} requests a second`}
            className="al-range"
          />
        </span>
      </span>{" "}
      requests a second, {toggle("rush", `absorb 10× ${system.writes}`)}, {toggle("fast", `keep ${system.reads} fast`)} and{" "}
      {toggle("zone", "survive losing a zone")}.
    </div>
  );
}
