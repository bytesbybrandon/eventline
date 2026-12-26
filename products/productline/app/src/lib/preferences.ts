// The storage key of a display preference: archline's own keys in archline's build, productline's in productline's,
// so productline never writes archline's keys (spec 071 FR-042, research R4).
export type Preference = "animate" | "drawer.left" | "drawer.right" | "looseEnds" | "lightBoard" | "mode" | "split" | "textHidden";

export const prefKey = (name: Preference) =>
  import.meta.env.MODE === "productline" ? `productline.v1.ui.${name}` : `archline.${name}`;
