// The open project and its shown side in the address (spec 078 FR-035): #project=<id>&side=<side>.
export type Side = "model" | "architecture";

export interface Address {
  id: string | null;
  /** As written: a side this page does not know stays readable, for the day it does. */
  side: string | null;
}

export const writeAddress = (id: string, side: string | null) => `#project=${encodeURIComponent(id)}${side ? `&side=${side}` : ""}`;

/** The address without a project, or with a damaged one, names nothing. */
export function readAddress(hash: string): Address {
  const m = /^#project=([^&]+)(.*)$/.exec(hash);
  try {
    if (m) return { id: decodeURIComponent(m[1]), side: new URLSearchParams(m[2]).get("side") };
  } catch {
    // A half-copied escape such as %E0%A4%A.
  }
  return { id: null, side: null };
}

/** The side to show: Model unless Architecture is asked for and on. */
export const sideOf = (asked: string | null, architectureOn: boolean): Side => (asked === "architecture" && architectureOn ? "architecture" : "model");
