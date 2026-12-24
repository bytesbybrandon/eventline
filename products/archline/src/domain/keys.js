// Draft keys for eventline elements, made only here (spec 009 FR-019). An element with an eventline @id is keyed by it, so
// a rename keeps its node and position (B9); else by its name, qualified with its context, so a second one of the name in
// another context doesn't move it (B8).
export const elementKey = (role, name) => `el:${role}:${String(name).toLowerCase()}`;
export const draftKey = (role, { id, name, context }) => elementKey(role, id ? `#${id}` : context ? `${context}.${name}` : name);
