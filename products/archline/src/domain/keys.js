// Draft keys for eventline elements, made only here (spec 009 FR-019). A read model's name is qualified with its context,
// so a second one of the name in another context doesn't move it (B8).
export const elementKey = (role, name) => `el:${role}:${String(name).toLowerCase()}`;
export const draftKey = (role, { name, context }) => elementKey(role, context ? `${context}.${name}` : name);
