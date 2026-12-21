// Draft keys for eventline elements: namespaced names until eventline's stable ids are used (issue #5).
export const elementKey = (role, name) => `el:${role}:${String(name).toLowerCase()}`;
