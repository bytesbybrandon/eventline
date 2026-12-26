// The size of the drawing in its pane (spec 078 FR-013): eventline's sizes, and productline's mock's Fit.
export type Zoom = "fit" | "width" | "height" | number;
export interface Size {
  w: number;
  h: number;
}

const PAD = 26; // the pane's border and a scrollbar, so a bar cannot change the size that made it appear
const FIT_MIN = 0.55; // as in eventline's app: Fit width and Fit height never draw smaller, and the drawing scrolls
const LARGEST_FIT = 1.25; // Fit never blows up a small model
export const STEP = 1.25;

export const limit = (scale: number) => Math.min(Math.max(scale, 0.2), 3);

/** How large the drawing is, in its own pixels, for a pane's outer size; never 0, for a pane that has no size yet. */
export function scaleFor(zoom: Zoom, drawing: Size, pane: Size): number {
  if (typeof zoom === "number") return zoom;
  const width = (pane.w - PAD) / drawing.w;
  const height = (pane.h - PAD) / drawing.h;
  if (zoom === "fit") return Math.max(0.01, Math.min(LARGEST_FIT, width, height));
  return Math.max(FIT_MIN, zoom === "width" ? width : height);
}

const WORDS = { fit: "Fit ", width: "Fit width ", height: "Fit height " };
export const zoomWords = (zoom: Zoom, scale: number) => `${typeof zoom === "number" ? "" : WORDS[zoom]}${Math.round(scale * 100)}%`;

/** The one axis a wheel scrolls: the gesture's own while it lasts, else where it points and there is room. */
export function wheelAxis(by: { x: number; y: number }, room: { x: boolean; y: boolean }, now: "x" | "y" | null, shift: boolean): "x" | "y" | null {
  if (now) return now;
  if (room.x && (Math.abs(by.x) > Math.abs(by.y) || !room.y || shift)) return "x";
  return room.y ? "y" : null;
}
