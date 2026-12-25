// Shared by the tests: the injected eventline functions and the fixtures.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const { parse } = require('eventline-axi/parser');
export const { check } = require('eventline-axi');
export const here = path.dirname(fileURLToPath(import.meta.url));
export const FIXTURES = ['billing.dsl', 'billing-front.dsl', 'twitter-pure.dsl', 'twitter-ui.dsl'];
export const fixture = (name) => fs.readFileSync(path.join(here, 'fixtures', name), 'utf8');
export const golden = (name) => fs.readFileSync(path.join(here, 'golden', name), 'utf8');
// demo 6.2 step 3: the code on line 22 renamed
export const renamed = () => fixture('billing-front.dsl').replace('reject AMOUNT_INVALID', 'reject AMOUNT_NOT_POSITIVE');
