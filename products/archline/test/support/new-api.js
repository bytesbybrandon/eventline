// Scenario API over documents for the Dyad recording (spec 009 Appendix A): every command, from the engine entry passed in.
export const must = (r) => { if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`); return r.value; };
export const serviceKey = (name) => `el:microservice:${name.toLowerCase()}`;
export const readModelKey = (name) => `el:read-model:${name.toLowerCase()}`;

export function dyadApi(engine, parse) {
  let n = 0;
  const app = engine.createArchline({ clock: { now: () => 't' }, ids: { next: () => `e${++n}` } });
  const draftOf = (text, name) => must(engine.importEventlineDsl(text, { parse, name }));
  const run = (method) => (doc, ...args) => must(app[method](doc, ...args));
  return {
    app,
    draftOf,
    baseline: () => app.initialState(),
    style: (doc, mode, persistence, topology) => run('changeTopology')(run('changePersistence')(run('changeStyle')(doc, mode), persistence), topology),
    setMode: run('changeStyle'),
    setPersistence: run('changePersistence'),
    setTopology: run('changeTopology'),
    importInto: (doc, text, name) => must(app.importDraft(doc, draftOf(text, name))),
    update: (doc, text, name) => must(app.updateModel(doc, draftOf(text, name))),
    group: (doc, label, names, share) => must(app.groupServices(doc, { label, services: names.map(serviceKey), share })),
    ungroup: run('ungroupServices'),
    scale: (doc, key, instances) => must(app.scaleService(doc, { service: key, instances })),
    resetScale: run('resetServiceScale'),
    setRuntime: run('setRuntime'),
    setStore: run('setStore'),
    removeStore: run('removeStore'),
    setPrimary: run('setPrimary'),
    setCache: run('setCache'),
    setCdn: run('setCdn'),
    setTenancy: run('setTenancy'),
    setDefaultLoad: run('setDefaultLoad'),
    setTarget: run('setTarget'),
    setZones: run('setZones'),
    setResponseTime: run('setResponseTime'),
    setOperation: run('setOperation'),
    setFailure: run('setFailure'),
    setDeadLetter: run('setDeadLetter'),
    setWorkflow: run('setWorkflow'),
    setUndo: run('setUndo'),
    editArch: run('editArch'),
    // .arch lines added at the end of the text, through EditArch.
    lines: (doc, ...lines) => must(app.editArch(doc, `${doc.arch.trimEnd()}\n${lines.join('\n')}\n`)),
    move: (doc, id, xy) => engine.movePosition(doc, id, xy),
  };
}
