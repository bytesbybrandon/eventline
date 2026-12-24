import { scopedOf } from '../arch/index.js';
// The imported model's services and ids, shared by the slices and the evolutions of the decider.
export const servicesOf = (state) => state.draft?.services || [];
// What .arch edits read the text with: the draft's ids and scoped names (spec 009 B8).
export const refsOf = (state) => ({ ids: state.draft?.ids, scoped: scopedOf(state.draft) });
export const serviceName = (state, key) => servicesOf(state).find((s) => s.key === key)?.label ?? key.replace(/^el:microservice:/, '');
// A scale target as the text names it: a unit by its name, otherwise the service.
export const targetName = (state, key) => state.groupings.find((gr) => `og:${gr.id}` === key)?.label ?? serviceName(state, key);
