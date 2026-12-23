// FR-020: one SHA-256 over the files a release of eventline-axi and @productline/kernel runs: eventline's lib/ and the
// kernel's package files. Line endings are read as LF, as git stores them.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const walk = (dir, rel) => {
  const at = path.join(dir, rel);
  if (!fs.statSync(at).isDirectory()) return [rel];
  return fs.readdirSync(at).flatMap((name) => walk(dir, path.posix.join(rel, name)));
};

export function sourceHash(eventlineDir, kernelDir) {
  const kernelFiles = [...JSON.parse(fs.readFileSync(path.join(kernelDir, 'package.json'), 'utf8')).files, 'package.json'];
  const files = [
    ...walk(eventlineDir, 'lib').map((rel) => [eventlineDir, rel, `eventline/${rel}`]),
    ...kernelFiles.flatMap((entry) => walk(kernelDir, entry)).map((rel) => [kernelDir, rel, `kernel/${rel}`]),
  ].sort((a, b) => (a[2] < b[2] ? -1 : 1));
  const hash = createHash('sha256');
  for (const [dir, rel, name] of files) hash.update(`${name}\0${fs.readFileSync(path.join(dir, rel), 'utf8').replace(/\r\n/g, '\n')}\0`);
  return hash.digest('hex');
}
