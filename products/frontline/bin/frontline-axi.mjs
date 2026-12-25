#!/usr/bin/env node
// frontline-axi (spec 073): --version answers from package.json alone (SC-002); every other command loads cli.mjs.
import { readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
if (argv.length === 1 && (argv[0] === '--version' || argv[0] === '-v')) {
  process.stdout.write(`${JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version}\n`);
} else {
  const { main } = await import('./cli.mjs');
  main(argv);
}
