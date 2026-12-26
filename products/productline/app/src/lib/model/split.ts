// Where the edge between the text and the drawing is, in percent of the page's width (spec 078 FR-030, FR-031).
export const SPLIT = { min: 20, max: 70, start: 38 };

/** A place the edge may have; what is not a number is read as the first one. */
export const splitOf = (percent: number) => (Number.isFinite(percent) ? Math.round(Math.min(SPLIT.max, Math.max(SPLIT.min, percent))) : SPLIT.start);

/** Where a key puts the edge, or null when it is not one of the edge's keys. */
export function splitKey(key: string, shift: boolean, now: number): number | null {
  const step = shift ? 10 : 2;
  const to: Record<string, number> = { ArrowLeft: now - step, ArrowRight: now + step, Home: SPLIT.min, End: SPLIT.max };
  return key in to ? splitOf(to[key]) : null;
}
