// The scenario API on archline's own engine, for the tests (scripts/record-reference.js builds one on the engine it records).
import fs from 'node:fs';
import { engine, parse } from './dyad-engine.js';
import { dyadApi, must, serviceKey, readModelKey } from './new-api.js';

export { parse, must, serviceKey, readModelKey };
export const dsl = (name) => fs.readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
export const api = dyadApi(engine, parse);
export const { app, draftOf } = api;
export const view = (doc) => engine.project(doc);
